import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  ParseBoolPipe,
  HttpCode,
  HttpStatus,
  DefaultValuePipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Posts')
@ApiBearerAuth()
@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  /**
   * POST /api/v1/posts — 게시글 생성
   * [#7 수정] authorId를 클라이언트에서 받지 않고 @CurrentUser()에서 가져옴
   */
  @Post()
  @ApiOperation({ summary: '게시글 생성' })
  create(
    @Body() createPostDto: CreatePostDto,
    @CurrentUser() currentUser: { id: number },
  ) {
    return this.postsService.create(createPostDto, currentUser.id);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: '게시글 목록 조회 (인증 불필요)' })
  @ApiQuery({ name: 'published', required: false, type: Boolean })
  findAll(
    @Query('published', new DefaultValuePipe(false), ParseBoolPipe)
    published: boolean,
  ) {
    return this.postsService.findAll(published);
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'ID로 게시글 조회 (인증 불필요)' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.postsService.findOne(id);
  }

  /**
   * PATCH /api/v1/posts/:id — 게시글 수정
   * [#6 수정] 서비스에서 소유권 확인
   */
  @Patch(':id')
  @ApiOperation({ summary: '게시글 수정 (본인 또는 관리자)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updatePostDto: UpdatePostDto,
    @CurrentUser() currentUser: { id: number; role: string },
  ) {
    return this.postsService.update(id, updatePostDto, currentUser);
  }

  /**
   * DELETE /api/v1/posts/:id — 게시글 삭제
   * [#6 수정] 서비스에서 소유권 확인
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: '게시글 삭제 (본인 또는 관리자)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() currentUser: { id: number; role: string },
  ) {
    return this.postsService.remove(id, currentUser);
  }
}
