// What the automatic WhatsApp answers may tell people (workflow 07 asks POST /api/automation/support-answer).
// The owner keeps this up to date. Fees are not written here: they come from the active membership
// plans in the app. A question this file and the plans do not answer goes to a coach in Chatwoot.
export const GYM_INFO = {
  name: 'MyPrimeFit',
  website: 'https://myprimefit.online',
  hours: 'Monday to Saturday, 6:00 am to 11:00 pm',
  location: 'COMSATS, Lahore',
  joining:
    'Sign up at https://myprimefit.online with your email address (a code is sent to confirm it). Then pay at the front desk and the gym starts your membership plan.',
  checkIn: 'Members open Check-in in the app and show their QR code at the front desk, where staff scan it.',
  app: 'In the app members log meals in plain words, follow diet and workout plans that their coach approves, track weight and progress, and ask a food assistant about their own day.',
  coaching: 'Every member has a coach who approves their diet and workout plans.',
  passwordHelp: 'Use "Forgot password?" on the sign-in page at https://myprimefit.online.',
};

// Opening hours in Asia/Karachi time: weekdays 1 (Monday) to 6 (Saturday), from 6:00 until 23:00.
export const OPEN_HOURS = { days: [1, 2, 3, 4, 5, 6], fromHour: 6, toHour: 23 };

// Sent when a message waits for a coach (at most once in two hours per conversation, see workflow 07).
export const HANDOFF_REPLY = {
  open: 'Thanks for reaching out to MyPrimeFit! A member of our team will reply to you shortly regarding this.',
  closed:
    'Thanks for reaching out to MyPrimeFit! A member of our team will reply to you regarding this when the gym opens (Monday to Saturday, 6:00 am to 11:00 pm).',
};
