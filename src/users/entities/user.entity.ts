/**
 * ========================================
 * 엔티티 (Entity) + 직렬화 (Serialization)
 * ========================================
 *
 * 엔티티는 데이터베이스 테이블과 1:1로 매핑되는 클래스입니다.
 * TypeORM 데코레이터로 컬럼, 관계, 인덱스 등을 정의합니다.
 *
 * 직렬화 (class-transformer):
 *   - @Exclude() : 응답에서 해당 필드를 제외 (비밀번호, 내부 플래그 등)
 *   - @Expose()  : 명시적으로 포함할 필드 지정 (excludeAll 전략과 함께 사용)
 *   - @Transform(): 값을 변환하여 응답 (날짜 포맷팅, 마스킹 등)
 *
 * ClassSerializerInterceptor와 함께 사용하면
 * 컨트롤러에서 엔티티를 직접 반환해도 민감한 필드가 자동으로 제외됩니다.
 *
 * 프로덕션 팁:
 *   - password는 반드시 bcrypt 등으로 해시하여 저장
 *   - @Exclude()로 응답에서 민감한 필드 제외
 *   - createdAt/updatedAt은 거의 모든 테이블에 필요
 *   - 인덱스(@Index)를 적절히 설정하여 쿼리 성능 확보
 */

import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { Exclude, Transform } from 'class-transformer';
import { Post } from '../../posts/entities/post.entity';

@Entity('users') // 테이블 이름
export class User {
  @PrimaryGeneratedColumn() // 자동 증가 기본키
  id!: number;

  @Column({ length: 100 })
  name!: string;

  @Column({ unique: true }) // 유니크 제약조건
  email!: string;

  /**
   * @Exclude() - API 응답에서 이 필드를 제외합니다.
   * 비밀번호처럼 절대 클라이언트에 노출되면 안 되는 필드에 사용합니다.
   * ClassSerializerInterceptor가 적용되어야 동작합니다.
   */
  @Column({ nullable: true, select: false }) // select: false → 기본 쿼리에서도 제외
  @Exclude() // 직렬화 시 제외
  password?: string;

  @Column({ default: 'user' }) // 기본값 설정
  role!: string;

  @Column({ default: true })
  isActive!: boolean;

  // 관계 설정: User 1 → N Post
  // (post) => post.author : Post 엔티티에서 이 관계의 역방향을 가리킴
  @OneToMany(() => Post, (post) => post.author)
  posts!: Post[];

  /**
   * @Transform() - 값을 변환하여 응답합니다.
   * 날짜를 한국 시간 문자열로 변환하는 예시입니다.
   */
  @CreateDateColumn() // INSERT 시 자동으로 현재 시간 설정
  @Transform(({ value }) => (value as Date)?.toISOString())
  createdAt!: Date;

  @UpdateDateColumn() // UPDATE 시 자동으로 현재 시간 갱신
  @Transform(({ value }) => (value as Date)?.toISOString())
  updatedAt!: Date;
}
