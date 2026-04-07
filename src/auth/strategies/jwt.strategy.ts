/**
 * ========================================
 * JWT Strategy (토큰 기반 인증)
 * ========================================
 *
 * 모든 인증이 필요한 요청에서 JWT를 검증합니다.
 *
 * 동작 흐름:
 *   1) 클라이언트가 Authorization: Bearer <token> 헤더로 요청
 *   2) JwtAuthGuard가 Passport를 통해 JwtStrategy.validate() 호출
 *   3) Passport가 토큰 서명 + 만료시간을 자동으로 검증
 *   4) 유효한 토큰 → validate()에서 DB 조회 후 req.user에 첨부
 *   5) 유효하지 않은 토큰 → 401 Unauthorized 자동 발생
 */

import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { JwtPayload } from '../auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      // jwt.secret은 configuration.ts에서 단일 소스로 관리
      secretOrKey: configService.get<string>('jwt.secret')!,
    });
  }

  /**
   * 토큰 서명/만료 검증이 통과한 후 호출됩니다.
   *
   * DB에서 사용자를 재조회하는 이유:
   * JWT는 서버가 발급한 이후 상태를 모른다 (stateless).
   * 관리자가 계정을 비활성화해도 기존 JWT는 만료 전까지 유효하다.
   * 따라서 매 요청마다 DB에서 isActive를 확인하여 비활성화된 계정을 즉시 차단한다.
   * (단점: 모든 인증 요청마다 DB 조회 1회 추가됨 → Redis 캐싱으로 완화 가능)
   */
  async validate(payload: JwtPayload) {
    const user = await this.usersRepository.findOne({
      where: { id: payload.sub },
      select: ['id', 'email', 'role', 'isActive'],
    });

    if (!user) {
      throw new UnauthorizedException('사용자를 찾을 수 없습니다');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('비활성화된 계정입니다');
    }

    return { id: user.id, email: user.email, role: user.role };
  }
}
