/**
 * ========================================
 * 파일 모듈 (Files Module)
 * ========================================
 *
 * 파일 업로드/다운로드를 처리하는 모듈입니다.
 *
 * NestJS의 파일 업로드는 Express의 multer를 기반으로 합니다.
 * @nestjs/platform-express에 포함되어 있어 별도 설치가 필요 없습니다.
 *
 * 프로덕션 아키텍처:
 *   클라이언트 → API 서버 → S3 (저장)
 *                          → CloudFront (서빙)
 *                          → DB (메타데이터)
 *
 * 또는 Presigned URL 패턴:
 *   1) 클라이언트가 서버에 업로드 URL 요청
 *   2) 서버가 S3 Presigned URL 생성하여 반환
 *   3) 클라이언트가 Presigned URL로 S3에 직접 업로드 (서버 부하 없음)
 *   4) 업로드 완료 후 서버에 메타데이터 저장 요청
 */

import { Module } from '@nestjs/common';
import { FilesController } from './files.controller';

@Module({
  controllers: [FilesController],
})
export class FilesModule {}
