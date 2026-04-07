/**
 * ========================================
 * 커스텀 데코레이터 - @Public()
 * ========================================
 *
 * 인증이 필요 없는 엔드포인트에 붙이는 데코레이터입니다.
 * SetMetadata로 메타데이터를 설정하고, Guard에서 Reflector로 읽어옵니다.
 *
 * 사용 예: @Public() + @Get('health') → 인증 없이 접근 가능
 *
 * 이것이 NestJS의 "메타데이터 + 리플렉터" 패턴입니다:
 *   1) 데코레이터로 메타데이터 설정 (SetMetadata)
 *   2) Guard/Interceptor에서 Reflector로 읽기 (reflector.get)
 */

import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

// SetMetadata는 해당 핸들러에 key-value 메타데이터를 첨부합니다
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
