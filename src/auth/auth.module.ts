/**
 * ========================================
 * 인증 모듈 (Auth Module)
 * ========================================
 *
 * JWT 기반 인증 시스템을 구성합니다.
 *
 * 모듈 구성:
 *   - PassportModule: Passport.js NestJS 통합
 *   - JwtModule: JWT 토큰 생성/검증
 *   - LocalStrategy: 이메일+비밀번호 인증 (로그인)
 *   - JwtStrategy: JWT 토큰 인증 (일반 요청)
 *
 * 보안 필수:
 *   - JWT 시크릿은 환경변수로만 관리 (configuration.ts에서 검증)
 *   - RS256 알고리즘 (공개키/개인키) 사용도 고려
 *   - Token 블랙리스트 (Redis) 구현 시 JwtStrategy에 추가 검증
 */

import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { LocalStrategy } from './strategies/local.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import { User } from '../users/entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    PassportModule.register({ defaultStrategy: 'jwt' }),

    // JWT 시크릿을 configuration.ts의 단일 소스에서 읽습니다
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('jwt.secret'),
        signOptions: { expiresIn: '15m' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, LocalStrategy, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}
