/**
 * ========================================
 * JWT Auth Guard
 * ========================================
 *
 * JWT 토큰 기반 인증 가드입니다.
 * AuthGuard('jwt')를 상속하여 @Public() 데코레이터 지원을 추가합니다.
 *
 * 이 가드는 AppModule에서 APP_GUARD로 글로벌 등록하면
 * 모든 엔드포인트에 자동으로 JWT 인증이 적용됩니다.
 * @Public() 데코레이터가 붙은 엔드포인트만 인증을 건너뜁니다.
 *
 * 기존 커스텀 AuthGuard와의 차이:
 *   - 이전: 직접 토큰 파싱 + 검증 (교육용)
 *   - 지금: Passport + JWT Strategy 연동 (프로덕션)
 */

import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  /**
   * @Public() 데코레이터가 있으면 인증을 건너뜁니다.
   * 없으면 부모 클래스(AuthGuard)의 canActivate를 실행하여
   * JWT Strategy를 통한 토큰 검증을 수행합니다.
   */
  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }
}
