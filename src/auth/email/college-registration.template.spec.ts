import {
  collegeRegistrationAckEmail,
  collegeRegistrationNotifyEmail,
} from './college-registration.template';

const details = {
  contactName: 'Dr Priya Sharma',
  collegeName: 'Pilot College',
  workEmail: 'dean@pilot.edu',
  contactPhone: '+91 98765 43210',
  message: 'We want to pilot with nursing students this term.',
};

describe('college registration email templates', () => {
  it('builds an ops notify email with all form fields', () => {
    const email = collegeRegistrationNotifyEmail(
      'https://www.awarecampus.com',
      details,
    );

    expect(email.subject).toContain('Pilot College');
    expect(email.html).toContain('Dr Priya Sharma');
    expect(email.html).toContain('dean@pilot.edu');
    expect(email.html).toContain('+91 98765 43210');
    expect(email.html).toContain('nursing students');
    expect(email.text).toContain('Contact name: Dr Priya Sharma');
    expect(email.text).toContain('Message: We want to pilot');
  });

  it('builds a college ack email with all form fields', () => {
    const email = collegeRegistrationAckEmail(
      'https://www.awarecampus.com',
      details,
    );

    expect(email.subject).toContain('Pilot College');
    expect(email.html).toContain('Hi Dr Priya Sharma');
    expect(email.html).toContain('dean@pilot.edu');
    expect(email.text).toContain('Phone: +91 98765 43210');
  });

  it('escapes HTML in submitted fields', () => {
    const email = collegeRegistrationNotifyEmail('https://example.com', {
      ...details,
      contactName: '<script>alert(1)</script>',
      message: 'Hello <b>world</b>',
    });

    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).toContain('Hello &lt;b&gt;world&lt;/b&gt;');
  });
});
