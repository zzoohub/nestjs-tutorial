/**
 * ========================================
 * DTO (Data Transfer Object)
 * ========================================
 *
 * DTO는 API로 전달되는 데이터의 형태를 정의합니다.
 * class-validator 데코레이터로 유효성 검증 규칙을 선언합니다.
 *
 * DTO vs Entity:
 *   - Entity: DB 스키마를 나타냄 (내부 표현)
 *   - DTO: API 인터페이스를 나타냄 (외부 표현)
 *   - 분리하면 DB 변경이 API에 영향을 주지 않음
 *
 * 보안 주의:
 *   - role, isActive 같은 민감한 필드는 DTO에 포함하지 않습니다
 *   - 이런 필드는 별도의 관리자 전용 DTO/엔드포인트로 관리해야 합니다
 *   - whitelist: true + forbidNonWhitelisted: true로 정의되지 않은 속성 차단
 */

import { IsString, IsEmail, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateUserDto {
  @ApiProperty({ example: '김개발', description: '사용자 이름' })
  @IsString({ message: '이름은 문자열이어야 합니다' })
  @MinLength(2, { message: '이름은 2글자 이상이어야 합니다' })
  @MaxLength(100, { message: '이름은 100글자 이하여야 합니다' })
  name!: string;

  @ApiProperty({ example: 'dev@example.com', description: '이메일 주소' })
  @IsEmail({}, { message: '올바른 이메일 형식이 아닙니다' })
  email!: string;

  // role은 의도적으로 제외 — 사용자가 자신의 역할을 설정할 수 없습니다
  // 관리자 승격은 별도의 관리자 전용 엔드포인트에서만 가능합니다
}
