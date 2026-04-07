/**
 * ========================================
 * Local Auth Guard
 * ========================================
 *
 * @nestjs/passport의 AuthGuard를 상속하여
 * Passport의 'local' 전략을 실행합니다.
 *
 * AuthGuard('local')은 내부적으로:
 *   1) 요청 본문에서 email/password 추출
 *   2) LocalStrategy.validate() 호출
 *   3) 성공 → req.user에 사용자 첨부
 *   4) 실패 → UnauthorizedException
 *
 * 로그인 엔드포인트에만 사용합니다:
 *   @UseGuards(LocalAuthGuard)
 *   @Post('login')
 *   login(@Request() req) { return this.authService.login(req.user); }
 */

import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class LocalAuthGuard extends AuthGuard('local') {}
