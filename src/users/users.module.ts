/**
 * ========================================
 * 기능 모듈 (Feature Module)
 * ========================================
 *
 * 각 기능(도메인)별로 모듈을 분리합니다.
 * Users 관련 컨트롤러, 서비스, 엔티티를 하나의 모듈로 묶습니다.
 *
 * TypeOrmModule.forFeature([Entity]):
 *   - 이 모듈에서 사용할 엔티티를 등록합니다
 *   - Repository<Entity>를 DI 컨테이너에 자동 등록합니다
 *   - 서비스에서 @InjectRepository(Entity)로 주입받을 수 있습니다
 *
 * exports:
 *   - UsersService를 export하면 다른 모듈에서 import하여 사용 가능
 *   - PostsModule에서 UsersService가 필요할 때 사용
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersSseController } from './users.controller.sse';
import { UsersService } from './users.service';
import { UsersScheduler } from './users.scheduler';
import { User } from './entities/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [UsersController, UsersSseController],
  providers: [UsersService, UsersScheduler],
  exports: [UsersService],
})
export class UsersModule {}
