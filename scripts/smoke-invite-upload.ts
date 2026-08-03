#!/usr/bin/env npx ts-node
/**
 * Live smoke test against a running API (npm run start:dev).
 * Usage: npx ts-node scripts/smoke-invite-upload.ts
 */
const API = process.env.API_URL ?? 'http://localhost:3001/api';
const STAFF_EMAIL = process.env.SMOKE_STAFF_EMAIL ?? 'dean@democollege.edu';
const STAFF_PASSWORD = process.env.SMOKE_STAFF_PASSWORD ?? 'Staff@123';

type JobBody = {
  job: {
    id: string;
    status: string;
    total: number;
    processed: number;
    summary: Record<string, number>;
    problemCount: number;
    errorMessage: string | null;
  } | null;
};

async function jsonFetch<T>(
  path: string,
  init: RequestInit & { token?: string } = {},
): Promise<{ status: number; body: T }> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
  };
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { ...headers, ...(init.headers as Record<string, string>) },
  });
  const body = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, body };
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function waitForJob(
  token: string,
  jobId: string,
  timeoutMs = 60_000,
): Promise<NonNullable<JobBody['job']>> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const { status, body } = await jsonFetch<JobBody>(
      `/college/invitations/jobs/${jobId}`,
      { token },
    );
    assert(status === 200, `poll failed: ${status}`);
    assert(body.job, 'job missing');
    if (body.job.status === 'completed' || body.job.status === 'failed') {
      return body.job;
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('job poll timed out');
}

async function main() {
  console.log(`Smoke invite upload → ${API}`);

  const login = await jsonFetch<{ accessToken?: string; token?: string }>(
    '/college/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ email: STAFF_EMAIL, password: STAFF_PASSWORD }),
    },
  );
  assert(login.status === 200 || login.status === 201, `login ${login.status}`);
  const token =
    (login.body as { accessToken?: string }).accessToken ??
    (login.body as { token?: string }).token;
  assert(token, 'no staff token');

  const stamp = Date.now();
  const students = [
    {
      email: `smoke.ok.${stamp}@example.com`,
      department: 'B.Sc Nursing',
      year: '2',
      fullName: 'Smoke Ok',
    },
    {
      email: `smoke.dup.${stamp}@example.com`,
      department: 'B.E',
      year: '1',
      fullName: 'Smoke Dup',
    },
    {
      email: `smoke.dup.${stamp}@example.com`,
      department: 'B.E',
      year: '3',
      fullName: 'Smoke Dup Two',
    },
    {
      email: 'not-an-email',
      department: 'CS',
      year: '1',
      fullName: 'Bad Email',
    },
  ];

  // Invalid email may fail class-validator before job — send only valid for create,
  // then separately test validation rejection.
  const bad = await jsonFetch('/college/invitations/jobs', {
    method: 'POST',
    token,
    body: JSON.stringify({
      students: [
        {
          email: 'bad',
          department: 'CS',
          year: '1',
          fullName: 'Bad',
        },
      ],
    }),
  });
  assert(bad.status === 400, `expected 400 for bad email, got ${bad.status}`);
  console.log('✓ rejects invalid email');

  const missingDept = await jsonFetch('/college/invitations/jobs', {
    method: 'POST',
    token,
    body: JSON.stringify({
      students: [{ email: `x.${stamp}@example.com` }],
    }),
  });
  assert(
    missingDept.status === 400,
    `expected 400 for missing dept, got ${missingDept.status}`,
  );
  console.log('✓ rejects missing department/year');

  const missingName = await jsonFetch('/college/invitations/jobs', {
    method: 'POST',
    token,
    body: JSON.stringify({
      students: [
        {
          email: `noname.${stamp}@example.com`,
          department: 'CS',
          year: '1',
        },
      ],
    }),
  });
  assert(
    missingName.status === 400,
    `expected 400 for missing fullName, got ${missingName.status}`,
  );
  console.log('✓ rejects missing fullName');

  const create = await jsonFetch<JobBody>('/college/invitations/jobs', {
    method: 'POST',
    token,
    body: JSON.stringify({
      students: students.filter((s) => s.email.includes('@')),
    }),
  });
  assert(
    create.status === 200 || create.status === 201,
    `create job ${create.status} ${JSON.stringify(create.body)}`,
  );
  assert(create.body.job, 'job not returned');
  // 2 unique after dedupe of 2 dup rows
  assert(
    create.body.job.total === 2,
    `expected total 2 after dedupe, got ${create.body.job.total}`,
  );
  console.log(`✓ created job ${create.body.job.id} (deduped to 2)`);

  const conflict = await jsonFetch('/college/invitations/jobs', {
    method: 'POST',
    token,
    body: JSON.stringify({
      students: [
        {
          email: `parallel.${stamp}@example.com`,
          department: 'CS',
          year: '1',
          fullName: 'Parallel User',
        },
      ],
    }),
  });
  // May be 409 if first job still active; if first already finished, 201 is ok
  if (conflict.status === 409) {
    console.log('✓ second upload blocked while job active (409)');
  } else {
    console.log(
      `· second upload status ${conflict.status} (first job may have finished already)`,
    );
  }

  const done = await waitForJob(token, create.body.job.id);
  assert(done.status === 'completed', `job ended as ${done.status}`);
  assert(done.processed === done.total, 'processed != total');
  console.log(
    `✓ job completed invited=${done.summary.invited} resent=${done.summary.resent} invalid=${done.summary.invalid}`,
  );

  const active = await jsonFetch<JobBody>('/college/invitations/jobs/active', {
    token,
  });
  assert(active.status === 200, 'active check failed');
  assert(active.body.job === null, 'active job should be clear after completion');
  console.log('✓ no active job after completion');

  const list = await jsonFetch<{ invitations: unknown[] }>(
    '/college/invitations?page=1&pageSize=20&status=pending',
    { token },
  );
  assert(list.status === 200, `list ${list.status}`);
  console.log(`✓ invitations list ok (${list.body.invitations?.length ?? 0} on page)`);

  console.log('\nAll invite upload smoke checks passed.');
}

main().catch((err) => {
  console.error('\nSMOKE FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
