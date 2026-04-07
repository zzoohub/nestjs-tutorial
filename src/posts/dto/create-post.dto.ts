import {
  IsString,
  IsOptional,
  IsBoolean,
  MinLength,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePostDto {
  @ApiProperty({ example: 'NestJS 시작하기', description: '게시글 제목' })
  @IsString()
  @MinLength(1, { message: '제목은 비어있을 수 없습니다' })
  @MaxLength(200, { message: '제목은 200글자 이하여야 합니다' })
  title!: string;

  @ApiProperty({ example: 'NestJS는 Node.js 백엔드 프레임워크입니다...', description: '게시글 본문' })
  @IsString()
  @MinLength(1)
  content!: string;

  // [#7 수정] authorId 제거 — 컨트롤러에서 @CurrentUser().id를 서비스에 전달합니다
  // 클라이언트가 임의의 authorId를 지정하면 게시글 사칭이 가능하므로
  // 작성자 ID는 반드시 서버에서 인증 정보로부터 결정해야 합니다

  @ApiPropertyOptional({ example: false, description: '공개 여부' })
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}
