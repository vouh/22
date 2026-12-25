import type { Metadata } from "next";
import Link from "next/link";
import { Contact, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of Use · Mustar Plan", description: "The rules for using Mustar Plan." };
export const revalidate = 86400; // the year in the footer stays right without a new release

export default function Terms() {
  return (
    <LegalPage
      title="Terms of Use"
      intro="These are the rules for using Mustar Plan. By creating an account or using the site, you agree to them. If you don't agree, please don't use it."
      sections={[
        ["What Mustar Plan is", <p key="b">Mustar Plan helps you plan goals, daily habits, reminders and money. It is a planning tool. It doesn&apos;t give financial, medical, legal or other professional advice, and it can&apos;t promise that you will reach a goal.</p>],
        ["Your account", <ul key="b"><li>You must be 16 or over. If you are 16 or 17, you must have permission from a parent or guardian before you use Mustar Plan.</li><li>Use your own email address and correct details.</li><li>Keep your password and sign-in codes to yourself. Tell us if you think someone else has used your account.</li><li>Only share your 4-number access code with people you are happy to show your front page to.</li></ul>],
        ["Using it fairly", <><p>Please don&apos;t:</p><ul><li>break the law or harm, threaten or trick anyone;</li><li>try to get into someone else&apos;s account, or guess their code;</li><li>upload a picture or wording you have no right to use, or that is illegal, hateful or sexual;</li><li>send reminders to people who don&apos;t want them;</li><li>attack, overload or copy the service.</li></ul></>],
        ["What you add stays yours", <p key="b">Your plans, wording and pictures belong to you. You allow us to store and show them only as needed to run the service for you. How we handle them is in the <Link href="/privacy">Privacy Policy</Link>.</p>],
        ["What belongs to us", <p key="b">The Mustar Plan name, logo, design and software belong to us or the people who license them to us. You may use them only by using the service.</p>],
        ["Reminders and availability", <p key="b">We work to keep Mustar Plan running, but it can be slow, change or stop, and reminders can arrive late or not at all. Don&apos;t rely on it for anything where a missed reminder could cause harm, such as taking medicine. Keep your own copy of anything important.</p>],
        ["Closing an account", <p key="b">You can stop at any time and ask us to delete your account through the <Contact />. We may suspend or remove an account that breaks these terms or puts the service or other people at risk.</p>],
        ["Our responsibility", <p key="b">The service is provided as it is. As far as the law allows, we are not responsible for losses that come from using it or not being able to use it, including lost information or decisions about money. Nothing here takes away rights that the law gives you.</p>],
        ["Changes and contact", <p key="b">We may update these terms. The date at the top shows the latest version, and using Mustar Plan after a change means you accept it. For any question, use the <Contact />.</p>],
      ]}
    />
  );
}
