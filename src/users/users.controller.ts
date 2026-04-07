/**
 * ========================================
 * 컨트롤러 (Controller)
 * ========================================
 *
 * 컨트롤러는 HTTP 요청을 받아서 적절한 서비스 메서드를 호출합니다.
 * 비즈니스 로직은 서비스에, 라우팅/요청 처리는 컨트롤러에 둡니다.
 *
 * @Controller('users') → /api/v1/users (글로벌 프리픽스 + 버저닝 적용)
 *
 * 보안 원칙:
 *   - PATCH/DELETE는 반드시 소유권 확인 (본인 또는 관리자만)
 *   - role 같은 민감한 필드는 DTO에서 제외
 *   - 읽기 전용 엔드포인트만 @Public()으로 공개
 */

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
  DefaultValuePipe,
  HttpCode,
  HttpStatus,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * POST /api/v1/users — 사용자 생성 (관리자 전용)
   *
   * 주의: 이 엔드포인트는 관리자만 호출해야 한다.
   * 일반 사용자의 회원가입은 /auth/register를 사용한다.
   * 여기서 생성된 계정은 비밀번호가 없어 이메일+비밀번호 로그인이 불가능하다.
   * 프로덕션에서는 임시 비밀번호를 생성하거나 이메일로 설정 링크를 발송해야 한다.
   */
  @Post()
  @ApiOperation({ summary: '사용자 생성 (관리자 전용)' })
  @ApiResponse({ status: 201, description: '생성 성공' })
  @ApiResponse({ status: 400, description: '유효성 검증 실패' })
  @ApiResponse({ status: 403, description: '관리자 권한 필요' })
  @ApiResponse({ status: 409, description: '이메일 중복' })
  create(
    @Body() createUserDto: CreateUserDto,
    @CurrentUser() currentUser: { role: string },
  ) {
    // 관리자만 사용자를 직접 생성할 수 있다.
    // 인증(Authentication)은 "누구인가", 인가(Authorization)는 "무엇을 할 수 있는가"이다.
    // JWT 토큰이 유효해도 role이 admin이 아니면 이 작업은 허용되지 않는다.
    if (currentUser.role !== 'admin') {
      throw new ForbiddenException('관리자만 사용자를 생성할 수 있습니다');
    }
    return this.usersService.create(createUserDto);
  }

  /**
   * GET /api/v1/users — 전체 사용자 조회
   * 페이지네이션 지원 (page, limit 쿼리 파라미터)
   */
  @Get()
  @Public()
  @ApiOperation({ summary: '전체 사용자 조회 (인증 불필요)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.usersService.findAll(page, Math.min(limit, 100));
  }

  /**
   * GET /api/v1/users/me — 현재 인증된 사용자 정보
   * 주의: ':id' 라우트보다 위에 선언해야 'me'가 id로 해석되지 않습니다.
   */
  @Get('me')
  @ApiOperation({ summary: '내 정보 조회' })
  getMe(@CurrentUser() user: { id: number; email: string; role: string }) {
    return this.usersService.findOne(user.id);
  }

  /**
   * GET /api/v1/users/:id — ID로 사용자 조회
   */
  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'ID로 사용자 조회 (인증 불필요)' })
  @ApiResponse({ status: 404, description: '사용자 없음' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  /**
   * PATCH /api/v1/users/:id — 사용자 정보 수정
   *
   * [#5 수정] 소유권 확인: 본인 또는 관리자만 수정 가능
   */
  @Patch(':id')
  @ApiOperation({ summary: '사용자 정보 수정 (본인 또는 관리자)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
    @CurrentUser() currentUser: { id: number; role: string },
  ) {
    this.assertOwnerOrAdmin(currentUser, id);
    return this.usersService.update(id, updateUserDto);
  }

  /**
   * DELETE /api/v1/users/:id — 사용자 삭제
   *
   * [#5 수정] 소유권 확인: 본인 또는 관리자만 삭제 가능
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: '사용자 삭제 (본인 또는 관리자)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() currentUser: { id: number; role: string },
  ) {
    this.assertOwnerOrAdmin(currentUser, id);
    return this.usersService.remove(id);
  }

  /**
   * 소유권 확인 — 수평적 권한 상승(IDOR) 방지
   *
   * 인증(Authentication)은 "누구인가"를 확인하지만,
   * 인가(Authorization)는 "무엇을 할 수 있는가"를 확인한다.
   * JWT가 유효해도 다른 사용자의 리소스에 접근하는 것은 별도로 차단해야 한다.
   * 이 검사가 없으면 인증된 사용자가 URL의 ID만 바꿔서 타인의 데이터를 수정/삭제할 수 있다.
   */
  private assertOwnerOrAdmin(
    currentUser: { id: number; role: string },
    targetId: number,
  ) {
    if (currentUser.id !== targetId && currentUser.role !== 'admin') {
      throw new ForbiddenException('본인의 정보만 수정/삭제할 수 있습니다');
    }
  }
}
