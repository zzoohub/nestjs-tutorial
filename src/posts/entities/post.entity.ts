/**
 * ========================================
 * 엔티티 관계 (Entity Relations)
 * ========================================
 *
 * TypeORM 관계 종류:
 *   - @OneToOne   : 1:1 (예: User ↔ Profile)
 *   - @OneToMany  : 1:N (예: User → Posts)
 *   - @ManyToOne  : N:1 (예: Post → User)
 *   - @ManyToMany : N:M (예: Post ↔ Tags)
 *
 * @ManyToOne + @JoinColumn:
 *   - 외래키(FK)를 가지는 쪽에 선언합니다
 *   - @JoinColumn은 FK 컬럼 이름을 지정합니다
 *   - nullable: false → 게시글은 반드시 작성자가 있어야 함
 */

import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('posts')
export class Post {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 200 })
  title!: string;

  @Column({ type: 'text' })
  content!: string;

  @Column({ default: false })
  isPublished!: boolean;

  // N:1 관계 - 여러 Post가 하나의 User에 속합니다
  // onDelete: 'CASCADE' → User 삭제 시 관련 Post도 함께 삭제
  @ManyToOne(() => User, (user) => user.posts, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'author_id' }) // FK 컬럼명을 명시적으로 지정
  author!: User;

  // FK 컬럼을 직접 접근하고 싶을 때 별도 컬럼으로 선언합니다
  // 관계를 로드하지 않고 ID만 필요할 때 유용합니다
  @Index() // 자주 검색하는 FK에는 인덱스 추가
  @Column({ name: 'author_id' })
  authorId!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
