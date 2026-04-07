/**
 * ========================================
 * Local Strategy (이메일 + 비밀번호 인증)
 * ========================================
 *
 * Passport의 Local Strategy를 NestJS에 통합합니다.
 * 로그인 엔드포인트에서 @UseGuards(LocalAuthGuard)와 함께 사용합니다.
 *
 * 동작 흐름:
 *   1) 클라이언트가 POST /auth/login에 email + password 전송
 *   2) LocalAuthGuard가 Passport를 통해 LocalStrategy.validate() 호출
 *   3) validate()에서 AuthService.validateUser()로 검증
 *   4) 검증 성공 → 반환값이 req.user에 첨부됨
 *   5) 검증 실패 → UnauthorizedException 자동 발생
 *
 * usernameField:
 *   - Passport는 기본적으로 'username' 필드를 찾습니다
 *   - 이메일로 로그인하려면 usernameField: 'email'로 변경해야 합니다
 */

import { Strategy } from 'passport-local';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';
import { AuthService } from '../auth.service';
import { User } from '../../users/entities/user.entity';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly authService: AuthService) {
    super({
      usernameField: 'email', // 'username' 대신 'email' 필드를 사용
    });
  }

  /**
   * Passport가 자동으로 호출합니다.
   * 반환된 값이 req.user에 첨부됩니다.
   * null이나 false를 반환하면 401 Unauthorized가 됩니다.
   */
  async validate(email: string, password: string): Promise<User> {
    return this.authService.validateUser(email, password);
  }
}
