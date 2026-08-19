import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';

jest.mock('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: {
      send: jest.fn(),
    },
  })),
}));

const details = {
  contactName: 'Dr Priya Sharma',
  collegeName: 'Pilot College',
  workEmail: 'dean@pilot.edu',
  contactPhone: '+91 98765 43210',
  message: 'We want to pilot with nursing students this term.',
};

describe('MailService.sendCollegeRegistrationEmails', () => {
  const originalEnv = process.env.NODE_ENV;
  let sendMock: jest.Mock;
  let logSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    sendMock = jest.fn().mockResolvedValue({ error: null });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Resend } = require('resend') as {
      Resend: jest.Mock;
    };
    Resend.mockImplementation(() => ({
      emails: { send: sendMock },
    }));
    logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    logSpy.mockRestore();
  });

  function buildService(env: Record<string, string | undefined> = {}) {
    const values: Record<string, string | undefined> = {
      RESEND_API_KEY: 're_test_key',
      EMAIL_FROM: 'AwareCampus <noreply@awarecampus.com>',
      APP_URL: 'https://www.awarecampus.com',
      COLLEGE_REGISTRATION_NOTIFY_TO: 'contact.awarecampus@gmail.com',
      ...env,
    };
    const config = {
      get: jest.fn((key: string) => values[key]),
    } as unknown as ConfigService;
    return new MailService(config);
  }

  it('skips sending outside production', async () => {
    process.env.NODE_ENV = 'development';
    const mail = buildService();

    await mail.sendCollegeRegistrationEmails(details);

    expect(sendMock).not.toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('skipped (non-production)'),
    );
  });

  it('sends ops notify and college ack in production', async () => {
    process.env.NODE_ENV = 'production';
    const mail = buildService();

    await mail.sendCollegeRegistrationEmails(details);

    expect(sendMock).toHaveBeenCalledTimes(2);
    expect(sendMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        to: 'contact.awarecampus@gmail.com',
        subject: expect.stringContaining('Pilot College'),
      }),
    );
    expect(sendMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        to: 'dean@pilot.edu',
        subject: expect.stringContaining('registration'),
      }),
    );
  });
});

describe('MailService.sendContactMessage', () => {
  const originalEnv = process.env.NODE_ENV;
  let sendMock: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    sendMock = jest.fn().mockResolvedValue({ error: null });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Resend } = require('resend') as {
      Resend: jest.Mock;
    };
    Resend.mockImplementation(() => ({
      emails: { send: sendMock },
    }));
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('sends the contact form to the ops inbox with reply-to', async () => {
    process.env.NODE_ENV = 'production';
    const values: Record<string, string | undefined> = {
      RESEND_API_KEY: 're_test_key',
      EMAIL_FROM: 'AwareCampus <noreply@awarecampus.com>',
      APP_URL: 'https://www.awarecampus.com',
      COLLEGE_REGISTRATION_NOTIFY_TO: 'contact.awarecampus@gmail.com',
    };
    const config = {
      get: jest.fn((key: string) => values[key]),
    } as unknown as ConfigService;
    const mail = new MailService(config);

    await mail.sendContactMessage({
      name: 'Priya',
      email: 'priya@college.edu',
      college: 'Demo College',
      message: 'Can we start a pilot this term?',
    });

    expect(sendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'contact.awarecampus@gmail.com',
        replyTo: 'priya@college.edu',
        subject: expect.stringContaining('Priya'),
      }),
    );
  });
});
