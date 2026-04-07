/**
 * ========================================
 * 게시글 서비스
 * ========================================
 *
 * [#7 수정] authorId는 컨트롤러에서 인증된 사용자 ID로 전달받습니다
 * [#6 수정] 수정/삭제 시 소유권을 확인합니다
 */

import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Post } from './entities/post.entity';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';

@Injectable()
export class PostsService {
  constructor(
    @InjectRepository(Post)
    private readonly postsRepository: Repository<Post>,
  ) {}

  /**
   * 게시글 생성 — authorId는 인증 정보에서 가져옴
   */
  async create(dto: CreatePostDto, authorId: number): Promise<Post> {
    const post = this.postsRepository.create({ ...dto, authorId });
    return this.postsRepository.save(post);
  }

  async findAll(onlyPublished = false): Promise<Post[]> {
    const where = onlyPublished ? { isPublished: true } : {};

    return this.postsRepository.find({
      where,
      relations: ['author'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: number): Promise<Post> {
    const post = await this.postsRepository.findOne({
      where: { id },
      relations: ['author'],
    });

    if (!post) {
      throw new NotFoundException(`ID ${id}인 게시글을 찾을 수 없습니다`);
    }

    return post;
  }

  /**
   * 게시글 수정 — 소유권 확인 포함
   */
  async update(
    id: number,
    dto: UpdatePostDto,
    currentUser: { id: number; role: string },
  ): Promise<Post> {
    const post = await this.findOne(id);
    this.assertOwnerOrAdmin(post, currentUser);

    const updated = await this.postsRepository.preload({ id, ...dto });
    if (!updated) {
      throw new NotFoundException(`ID ${id}인 게시글을 찾을 수 없습니다`);
    }

    return this.postsRepository.save(updated);
  }

  /**
   * 게시글 삭제 — 소유권 확인 포함
   */
  async remove(
    id: number,
    currentUser: { id: number; role: string },
  ): Promise<void> {
    const post = await this.findOne(id);
    this.assertOwnerOrAdmin(post, currentUser);

    await this.postsRepository.delete(id);
  }

  /**
   * 게시글 작성자 또는 관리자인지 확인 — IDOR(Insecure Direct Object Reference) 방지
   *
   * API 요청의 :id 파라미터는 클라이언트가 임의로 변경할 수 있다.
   * 인증된 사용자라도 다른 사용자의 게시글을 수정/삭제할 수 없어야 한다.
   * 이 검사가 없으면 URL의 ID만 바꿔서 타인의 게시글을 조작할 수 있다.
   */
  private assertOwnerOrAdmin(
    post: Post,
    currentUser: { id: number; role: string },
  ) {
    if (post.authorId !== currentUser.id && currentUser.role !== 'admin') {
      throw new ForbiddenException('본인의 게시글만 수정/삭제할 수 있습니다');
    }
  }
}
