/**
 * ========================================
 * 파일 업로드 (File Upload)
 * ========================================
 *
 * NestJS는 Express의 multer를 내장하여 파일 업로드를 지원합니다.
 *
 * 보안 주의사항:
 *   - 파일명은 서버에서 생성 (클라이언트 파일명 사용 금지)
 *   - MIME 타입 화이트리스트로 제한
 *   - 업로드 크기 제한 필수
 *   - Path Traversal 공격 방지 (resolve + 경로 비교)
 *   - 프로덕션에서는 S3/GCS 사용 + CDN 서빙 권장
 */

import {
  Controller,
  Post,
  Get,
  Param,
  Res,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  BadRequestException,
  StreamableFile,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { resolve, sep } from 'path';
import { createReadStream, existsSync } from 'fs';
import { randomUUID } from 'crypto';
import { Response } from 'express';

// 업로드 디렉토리의 절대 경로 (Path Traversal 방지용)
const UPLOADS_DIR = resolve(process.cwd(), 'uploads');

// MIME 타입 → 확장자 매핑 (클라이언트 확장자를 사용하지 않음)
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const ALLOWED_MIME_TYPES = Object.keys(MIME_TO_EXT);

// [#10 수정] 파일명을 서버에서 UUID로 생성하고, 확장자는 MIME 타입에서 결정
const storage = diskStorage({
  destination: './uploads',
  filename: (_req, file, callback) => {
    const ext = MIME_TO_EXT[file.mimetype] ?? '';
    // crypto.randomUUID()를 사용한다.
    // Math.random()은 암호학적으로 안전하지 않아 파일명 예측이 가능하다.
    // 예측 가능한 파일명은 공격자가 다른 사용자의 업로드 파일에 직접 접근하는 데 사용될 수 있다.
    // Node.js crypto 모듈의 randomUUID()는 128비트 암호학적 무작위성을 보장한다.
    callback(null, `${randomUUID()}${ext}`);
  },
});

// 주의: 현재 구현은 클라이언트가 제공한 MIME 타입(Content-Type 헤더)을 신뢰한다.
// 프로덕션에서는 file-type 라이브러리로 파일 앞부분의 magic bytes를 읽어
// 실제 파일 형식을 검증해야 한다. 클라이언트가 Content-Type을 조작할 수 있기 때문이다.
// 예: Content-Type: image/jpeg로 보내면서 실제 내용은 PHP 스크립트인 경우
const fileFilter = (
  _req: any,
  file: Express.Multer.File,
  callback: (error: Error | null, acceptFile: boolean) => void,
) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    callback(null, true);
  } else {
    callback(
      new BadRequestException(
        `허용되지 않는 파일 형식입니다: ${file.mimetype}`,
      ),
      false,
    );
  }
};

@ApiTags('Files')
@ApiBearerAuth()
@Controller('files')
export class FilesController {
  /**
   * POST /api/v1/files/upload — 단일 파일 업로드
   */
  @Post('upload')
  @ApiOperation({ summary: '단일 파일 업로드' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage,
      fileFilter,
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  uploadFile(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }),
          new FileTypeValidator({ fileType: /^image\/(jpeg|png|gif|webp)$|^application\/pdf$/ }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    return {
      originalName: file.originalname,
      fileName: file.filename,
      mimeType: file.mimetype,
      size: file.size,
      path: `/api/v1/files/${file.filename}`,
    };
  }

  /**
   * POST /api/v1/files/upload-multiple — 다수 파일 업로드 (최대 5개)
   */
  @Post('upload-multiple')
  @ApiOperation({ summary: '다수 파일 업로드 (최대 5개)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FilesInterceptor('files', 5, {
      storage,
      fileFilter,
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  uploadFiles(@UploadedFiles() files: Express.Multer.File[]) {
    return files.map((file) => ({
      originalName: file.originalname,
      fileName: file.filename,
      mimeType: file.mimetype,
      size: file.size,
      path: `/api/v1/files/${file.filename}`,
    }));
  }

  /**
   * GET /api/v1/files/:filename — 파일 다운로드
   *
   * [#9 수정] Path Traversal 방지:
   * - resolve()로 정규 경로를 구한 후
   * - 반드시 UPLOADS_DIR 내부에 있는지 검증
   */
  @Get(':filename')
  @ApiOperation({ summary: '파일 다운로드' })
  getFile(
    @Param('filename') filename: string,
    @Res({ passthrough: true }) res: Response,
  ): StreamableFile {
    // 정규 경로로 변환 후 업로드 디렉토리 내에 있는지 검증
    const filePath = resolve(UPLOADS_DIR, filename);

    if (!filePath.startsWith(UPLOADS_DIR + sep)) {
      throw new BadRequestException('유효하지 않은 파일명입니다');
    }

    if (!existsSync(filePath)) {
      throw new BadRequestException('파일을 찾을 수 없습니다');
    }

    const stream = createReadStream(filePath);

    // Content-Type을 명시적으로 설정한다.
    // 서버가 Content-Type을 생략하면 브라우저가 MIME 스니핑을 수행하여
    // 공격자가 PDF로 위장한 HTML을 업로드해 스크립트를 실행할 수 있다.
    // Helmet의 X-Content-Type-Options: nosniff와 함께 이중으로 방어한다.
    const ext = filePath.substring(filePath.lastIndexOf('.'));
    const EXT_TO_MIME: Record<string, string> = {
      '.jpg': 'image/jpeg', '.png': 'image/png',
      '.gif': 'image/gif', '.webp': 'image/webp',
      '.pdf': 'application/pdf',
    };
    const contentType = EXT_TO_MIME[ext] ?? 'application/octet-stream';

    const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${safeFilename}"`,
    });

    return new StreamableFile(stream);
  }
}
