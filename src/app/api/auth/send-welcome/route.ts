import { NextResponse } from 'next/server';
import { escapeHtml, isEmail, sendGmail, readTemplate } from '@/lib/server-utils';

export async function POST(request: Request) {
    try {
        const { email, name: rawName } = await request.json();
        const name = escapeHtml(rawName, 50);

        if (!isEmail(email)) {
            return NextResponse.json({ error: 'A valid email is required' }, { status: 400 });
        }

        let htmlContent = readTemplate('welcome');
        if (htmlContent) {
            htmlContent = htmlContent.replace('{{USER_NAME}}', () => name || 'there');
        } else {
            htmlContent = `<h3>Welcome to QuizWhiz, ${name || 'there'}!</h3><p>Your account is ready.</p>`;
        }

        const result = await sendGmail({
            to: email,
            subject: 'Welcome to QuizWhiz!',
            text: `Hi ${name || 'there'},\n\nWelcome to QuizWhiz! We are excited to have you on board.`,
            html: htmlContent,
        });

        if (!result) {
            return NextResponse.json({ success: true, warning: 'Email mocked (missing credentials)' });
        }
        
        if (!result.success) {
            return NextResponse.json({ error: 'Failed to send email' }, { status: 500 });
        }

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Failed to send Welcome Email:', error.message);
        return NextResponse.json({ error: 'Failed to send email' }, { status: 500 });
    }
}
