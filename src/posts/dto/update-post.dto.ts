import { PartialType } from '@nestjs/swagger';
import { CreatePostDto } from './create-post.dto';

/**
 * PartialType: CreatePostDto의 모든 필드를 optional로 만듭니다.
 * 결과: { title?: string, content?: string, isPublished?: boolean }
 */
export class UpdatePostDto extends PartialType(CreatePostDto) {}
