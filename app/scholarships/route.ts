import { NextResponse } from 'next/server';

// The planner remains on its owner-only host. Do not copy private records here.
export const dynamic = 'force-dynamic';
export function GET() {
  const response = NextResponse.redirect('https://lateef-scholarship-planner-2027.carefulblossom7.chatgpt.site/', 307);
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}
