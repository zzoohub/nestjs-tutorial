/**
 * ========================================
 * 메일 서비스 (Mail Service)
 * ========================================
 *
 * @nestjs-modules/mailer를 사용한 이메일 발송 서비스입니다.
 *
 * 이메일 발송 인프라:
 *   - 개발: ethereal.email (가짜 SMTP 서버, 실제 발송 X)
 *   - 스테이징: mailtrap.io (샌드박스)
 *   - 프로덕션: AWS SES, SendGrid, Mailgun 등
 *
 * 템플릿 엔진:
 *   - Handlebars (기본, 가볍고 간단)
 *   - Pug, EJS 등도 지원
 *
 * 프로덕션 팁:
 *   - 이메일 발송은 Queue(Bull)로 비동기 처리
 *   - 발송 실패 시 재시도 로직 필수 (지수 백오프)
 *   - 발송 기록을 DB에 저장하여 추적
 *   - Rate Limiting으로 SES 등의 발송 한도 준수
 *   - SPF, DKIM, DMARC 설정으로 스팸 방지
 */

import { Injectable, Logger } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly mailerService: MailerService) {}

  /**
   * 환영 이메일 발송
   * 실제 프로덕션에서는 Queue를 통해 비동기로 발송합니다.
   */
  async sendWelcomeEmail(email: string, name: string): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: email,
        subject: `${name}님, 가입을 환영합니다!`,
        // template 대신 html로 직접 작성 (교육용 간소화)
        // 프로덕션에서는 handlebars 템플릿 파일 사용
        // 주의: 이메일 내 링크는 반드시 환경변수(APP_BASE_URL)로 구성해야 한다.
        // localhost:3000은 수신자의 브라우저에서는 아무 의미가 없기 때문이다.
        // 비밀번호 재설정 링크가 잘못되면 계정 복구가 불가능해진다.
        html: `
          <div style="font-family: 'Apple SD Gothic Neo', sans-serif; max-width: 600px; margin: 0 auto;">
            <h1 style="color: #333;">환영합니다, ${name}님! 🎉</h1>
            <p>NestJS Tutorial 서비스에 가입해주셔서 감사합니다.</p>
            <p>아래 버튼을 클릭하여 시작하세요:</p>
            <a href="${process.env.APP_BASE_URL ?? 'http://localhost:3000'}"
               style="display:inline-block; padding:12px 24px; background:#0070f3;
                      color:#fff; text-decoration:none; border-radius:6px;">
              시작하기
            </a>
            <hr style="border:none; border-top:1px solid #eee; margin:32px 0;">
            <p style="color:#999; font-size:12px;">
              본 메일은 발신 전용입니다. 문의사항은 support@example.com으로 연락해주세요.
            </p>
          </div>
        `,
      });

      this.logger.log(`환영 이메일 발송 완료: ${email}`);
    } catch (error) {
      // 이메일 발송 실패가 핵심 비즈니스 로직을 막으면 안 됩니다
      // 로그를 남기고, 재시도 큐에 넣거나 모니터링 알림을 보냅니다
      this.logger.error(`환영 이메일 발송 실패: ${email}`, (error as Error).stack);
    }
  }

  /**
   * 비밀번호 재설정 이메일 발송
   */
  async sendPasswordResetEmail(email: string, resetToken: string): Promise<void> {
    try {
      const baseUrl = process.env.APP_BASE_URL ?? 'http://localhost:3000';
      const resetUrl = `${baseUrl}/reset-password?token=${resetToken}`;

      await this.mailerService.sendMail({
        to: email,
        subject: '비밀번호 재설정 요청',
        html: `
          <div style="font-family: 'Apple SD Gothic Neo', sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>비밀번호 재설정</h2>
            <p>아래 링크를 클릭하여 비밀번호를 재설정하세요.</p>
            <p>이 링크는 1시간 후 만료됩니다.</p>
            <a href="${resetUrl}"
               style="display:inline-block; padding:12px 24px; background:#0070f3;
                      color:#fff; text-decoration:none; border-radius:6px;">
              비밀번호 재설정
            </a>
            <p style="color:#999; font-size:12px; margin-top:32px;">
              본인이 요청하지 않았다면 이 메일을 무시하세요.
            </p>
          </div>
        `,
      });

      this.logger.log(`비밀번호 재설정 이메일 발송: ${email}`);
    } catch (error) {
      this.logger.error(`비밀번호 재설정 이메일 발송 실패: ${email}`, (error as Error).stack);
    }
  }
}
