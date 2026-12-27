import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy · Mustar Plan", description: "What Mustar Plan keeps, why, and the choices you have." };
export const revalidate = 86400; // the year in the footer stays right without a new release

// Keep this true to the code: lib/types.ts, lib/supabase.ts, lib/access-server.ts and supabase/schema.sql.
export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="Your plans are personal. This page says what Mustar Plan keeps, why, who helps us run it, and what you can do about it."
      sections={[
        ["What we keep", <ul key="b">
          <li><b>Your account:</b> your name, email address, password and when you accepted our terms. The password is stored scrambled, so we can&apos;t read it.</li>
          <li><b>What you add:</b> your goals, habits, check-ins, schedule, reminders, money entries, date of birth, currency, time zone and any email addresses you choose for reminders.</li>
          <li><b>Your devices:</b> if you turn on notifications, the address your browser gives us for reaching that device. Notifications keep arriving after you sign out, until you turn them off in Settings or someone else signs in on that device.</li>
          <li><b>Your look:</b> your colours, fonts, front-page wording, access code and picture. Pictures are made smaller on your device before they are uploaded, which also removes hidden details such as where a photo was taken.</li>
          <li><b>Resets:</b> if you reset your plan, the date and the kind of reset, so we can keep to the limit of 3 a year.</li>
          <li><b>Security records:</b> to stop people guessing codes and passwords, we count recent tries using a scrambled form of the internet address or email. A count is only used for 15 minutes.</li>
        </ul>],
        ["How we use it", <><p>We use it to run your account: to sign you in, save your plan, show your progress, send the codes and reminders you ask for, and keep the service safe.</p><p>We don&apos;t sell your information, show adverts or use advertising trackers.</p></>],
        ["Who can see it", <><p>Your goals, habits and money entries are private to your account. Other people using Mustar Plan can&apos;t see them, and the app has no screen that shows them to us. We can see your name, email address and whether your account is suspended, so we can help you or close an account. Our team could technically reach stored information, and would only do so to fix a problem, keep the service safe, answer your request or follow the law.</p><p><b>Your access code is different.</b> Anyone who enters it can see your front page: your colours, wording and picture. Don&apos;t use a picture you want to keep private.</p></>],
        ["Companies that help us", <><p>We use other companies to host the website, store accounts, plans and pictures, and deliver emails, including reminders that contain the name of the habit or reminder and any description you add to it. If you turn on notifications, they reach your device through your browser&apos;s own service, such as Google&apos;s or Apple&apos;s, which can&apos;t read what they say. They handle this information for us so the service can work.</p><p>They may keep technical logs, such as internet addresses, and may store information outside your country.</p></>],
        ["What stays on your device", <p key="b">We use your browser&apos;s storage and one cookie to keep you signed in until 12 hours after you last used the app. The storage also lets us remember your colours and picture, and lets the app open without a connection. Clearing your browser&apos;s data for this site removes all of it.</p>],
        ["How long we keep it", <p key="b">We keep your information while you have an account. When an account is deleted, its plan and picture are deleted with it. Copies in our providers&apos; backups and logs can take longer to disappear.</p>],
        ["Your choices", <><p>You can change or delete your goals, habits, money entries and picture in the app at any time. To get a copy of your information, correct it or delete your whole account, write to us through the <Contact />. We may need to check that the account is yours.</p><p>The law where you live, such as Kenya&apos;s Data Protection Act, may give you more rights, including the right to complain to your data protection authority.</p></>],
        ["Age limit", <p key="b">Mustar Plan is only for people aged 16 and over. If you are 16 or 17, you must have permission from a parent or guardian before you use it. If we learn that an account belongs to someone under 16, we will delete it.</p>],
        ["Keeping it safe", <p key="b">Connections are encrypted, signing in needs a code sent to your email, and database rules keep each account separate. No online service is perfectly safe, so use a strong password that you don&apos;t use anywhere else.</p>],
        ["Changes and contact", <p key="b">If this policy changes, we&apos;ll update this page and its date. For any question, use the <Contact />.</p>],
      ]}
    />
  );
}
