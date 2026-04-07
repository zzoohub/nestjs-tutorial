/**
 * ========================================
 * PartialType 유틸리티
 * ========================================
 *
 * @nestjs/mapped-types의 PartialType은 기존 DTO의 모든 필드를 optional로 만듭니다.
 * PATCH 요청처럼 일부 필드만 업데이트할 때 유용합니다.
 *
 * CreateUserDto의 필드:
 *   name: string (필수)     → name?: string (선택)
 *   email: string (필수)    → email?: string (선택)
 *   role?: string (선택)    → role?: string (선택)
 *
 * 다른 유틸리티:
 *   - PickType(Dto, ['field1', 'field2']) : 특정 필드만 선택
 *   - OmitType(Dto, ['field1'])           : 특정 필드 제외
 *   - IntersectionType(DtoA, DtoB)        : 두 DTO 합침
 */

import { PartialType } from '@nestjs/swagger'; // Swagger 호환 버전 사용
import { CreateUserDto } from './create-user.dto';

export class UpdateUserDto extends PartialType(CreateUserDto) {}
