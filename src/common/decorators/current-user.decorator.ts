/**
 * ========================================
 * 커스텀 데코레이터 - @CurrentUser()
 * ========================================
 *
 * 컨트롤러에서 인증된 사용자 정보를 쉽게 가져오는 파라미터 데코레이터입니다.
 *
 * 사용 전: @Req() req → req.user
 * 사용 후: @CurrentUser() user → user (깔끔!)
 *
 * createParamDecorator는 커스텀 파라미터 데코레이터를 만드는 팩토리입니다.
 * data 파라미터에 데코레이터에 전달된 인자가 들어옵니다.
 *
 * 예: @CurrentUser('email') → data = 'email' → user.email만 반환
 */

import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;

    // data가 지정되면 해당 속성만 반환 (예: @CurrentUser('email'))
    // 아니면 전체 user 객체 반환
    return data ? user?.[data] : user;
  },
);
