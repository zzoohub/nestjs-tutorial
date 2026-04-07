/**
 * ========================================
 * 게시글 모듈
 * ========================================
 *
 * PostsService는 더 이상 UsersService를 직접 주입받지 않습니다.
 * authorId 검증은 DB의 외래키 제약조건이 담당하고,
 * 작성자 정보는 @CurrentUser() 데코레이터로 컨트롤러에서 전달합니다.
 *
 * 모듈 간 의존성이 필요한 경우의 패턴은 여전히 유효합니다:
 *   - imports: [OtherModule] → OtherModule.exports의 서비스 사용 가능
 *   - 순환 의존성 발생 시 forwardRef(() => OtherModule) 사용
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';
import { Post } from './entities/post.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Post])],
  controllers: [PostsController],
  providers: [PostsService],
})
export class PostsModule {}
