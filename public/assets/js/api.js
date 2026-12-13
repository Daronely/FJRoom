let csrf;
async function request(options) {
    const response = await fetch('api.php', {
        cache: 'no-store', signal: AbortSignal.timeout(10000), ...options
    });
    const body = await response.json();
    if (!response.ok) {
        const err = new Error(body.error || 'unavailable');
        err.retry = Number(response.headers.get('Retry-After')) || 0;
        throw err;
    }
    return body;
}
export async function bootstrap() {
    const body = await request({});
    csrf = body.csrf;
    return body.ice;
}
export function post(action, data) {
    return request({
        method: 'POST',
        headers: {'Content-Type':'application/json','X-FJ-CSRF':csrf},
        body: JSON.stringify({action, ...data}),
        keepalive: action === 'leave'
    });
}
export function describe(error) {
    return ({
        invite:'کد یا رمز درست نیست، یا زمان اتاق تمام شده است.',
        session:'نشست معتبر نیست. صفحه را تازه کن و اجازهٔ ذخیرهٔ کوکی را بده.',
        taken:'این نام در اتاق هست. نام دیگری انتخاب کن.',
        duplicate:'با این مرورگر در اتاق هستی. به برگهٔ قبلی برگرد.',
        password:'رمز باید حداقل ۶ نویسه و حداکثر ۷۲ بایت باشد.',
        invalid:'اطلاعات واردشده را بررسی کن.',
        name:'از حروف و اعداد برای نام استفاده کن. حداکثر ۳۰ نویسه.',
        full:'هر دو جای این اتاق پر است.',
        closed:'اتاق بسته شده یا زمان اتصال تمام شده است.',
        replaced:'اتاق در برگهٔ دیگری باز شده است.',
        slow:'درخواست‌ها زیاد است. کمی بعد دوباره امتحان کن.'
    })[error.message] || 'ارتباط با سرور برقرار نشد. دوباره امتحان کن.';
}
