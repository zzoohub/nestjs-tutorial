/**
 * ========================================
 * 메일 모듈 (Mail Module)
 * ========================================
 *
 * @nestjs-modules/mailer를 설정합니다.
 *
 * transport 설정:
 *   - 개발: { host: 'localhost', port: 1025 } (MailHog, Ethereal 등)
 *   - 프로덕션: SES, SendGrid 등의 SMTP 설정
 *
 * 개발 환경에서 이메일 테스트:
 *   1) Ethereal: https://ethereal.email (가짜 SMTP, 웹에서 확인)
 *   2) MailHog: Docker로 로컬 SMTP 서버 실행
 *      docker run -p 1025:1025 -p 8025:8025 mailhog/mailhog
 *   3) Mailtrap: https://mailtrap.io (SaaS 샌드박스)
 */

import { Module } from '@nestjs/common';
import { MailerModule } from '@nestjs-modules/mailer';
import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';

@Module({
  imports: [
    MailerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        transport: {
          // 개발 환경: 로컬 SMTP (MailHog 등)
          // 프로덕션: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS 환경변수 사용
          host: config.get('SMTP_HOST', 'localhost'),
          port: config.get('SMTP_PORT', 1025),
          // [#16 수정] 프로덕션에서는 TLS 필수
          ignoreTLS: config.get('NODE_ENV') !== 'production',
          auth: config.get('SMTP_USER')
            ? {
                user: config.get('SMTP_USER'),
                pass: config.get('SMTP_PASS'),
              }
            : undefined,
        },
        defaults: {
          from: config.get('MAIL_FROM', '"NestJS Tutorial" <noreply@example.com>'),
        },
      }),
    }),
  ],
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
