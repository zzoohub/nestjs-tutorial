/**
 * ========================================
 * 파이프 (Pipe)
 * ========================================
 *
 * 파이프는 컨트롤러 핸들러의 인자를 변환하거나 검증합니다.
 *
 * 실행 순서: Guard → Interceptor → Pipe → Controller
 *
 * NestJS 내장 파이프:
 *   - ValidationPipe   : class-validator로 DTO 검증
 *   - ParseIntPipe     : 문자열 → 정수 변환
 *   - ParseBoolPipe    : 문자열 → boolean 변환
 *   - ParseUUIDPipe    : UUID 형식 검증
 *   - DefaultValuePipe : 기본값 설정
 *
 * 이 예제는 커스텀 파이프를 만드는 방법을 보여줍니다.
 * 실무에서는 내장 ParseIntPipe를 쓰는 것이 일반적이지만,
 * 커스텀 에러 메시지가 필요할 때 직접 만들어 사용합니다.
 */

import {
  PipeTransform,
  Injectable,
  ArgumentMetadata,
  BadRequestException,
} from '@nestjs/common';

@Injectable()
export class CustomParseIntPipe implements PipeTransform<string, number> {
  transform(value: string, metadata: ArgumentMetadata): number {
    const parsed = parseInt(value, 10);

    if (isNaN(parsed)) {
      // metadata.type: 'body' | 'query' | 'param' | 'custom'
      // metadata.data: 파라미터 이름 (예: 'id')
      throw new BadRequestException(
        `'${metadata.data}'의 값 '${value}'은(는) 유효한 정수가 아닙니다`,
      );
    }

    return parsed;
  }
}
