import { NextRequest, NextResponse } from 'next/server';

/**
 * Proxies revalidation requests to the customer-facing website if configured.
 * Gracefully returns 200 if REVALIDATION_SECRET is not set in admin-panel env.
 */
export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const path = searchParams.get('path') || '/menu';
    const websiteUrl = (
      process.env.WEBSITE_URL ||
      process.env.NEXT_PUBLIC_WEBSITE_URL ||
      'https://www.goodtimesbarandgrill.com'
    ).replace(/\/$/, '');
    const secret = process.env.REVALIDATION_SECRET;

    if (!secret) {
      return NextResponse.json({ skipped: true, reason: 'REVALIDATION_SECRET not configured' });
    }

    const res = await fetch(
      `${websiteUrl}/api/revalidate?path=${encodeURIComponent(path)}&secret=${encodeURIComponent(secret)}`,
      { method: 'POST' }
    );

    const data = await res.json().catch(() => ({}));
    return NextResponse.json({ forwarded: true, status: res.status, data });
  } catch (error) {
    console.error('Failed to revalidate customer website:', error);
    return NextResponse.json({ forwarded: false }, { status: 200 });
  }
}
