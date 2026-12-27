import React from "react";
import { Link } from "react-router-dom";

const PrivacyPolicy: React.FC = () => (
  <main className="min-h-screen bg-[#080d18] px-5 pb-20 pt-32 text-slate-100">
    <article className="mx-auto max-w-4xl">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-blue-300">Forensiq / Privacy</p>
      <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">Privacy notice</h1>
      <p className="mt-4 text-sm text-slate-400">Last updated: 28 December 2026</p>

      <div className="mt-10 space-y-9 text-sm leading-7 text-slate-300">
        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">What this notice covers</h2>
          <p>
            This notice describes how the current Forensiq application handles information. The
            public project documentation describes Forensiq as software intended for research,
            forensic analysis, and educational use. The public repository does not identify a
            registered company, registered office, or governing-law jurisdiction. This page
            therefore describes the software's current data flows; it does not claim that a
            particular legal entity or jurisdiction has been established.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Information the application handles</h2>
          <ul className="list-disc space-y-3 pl-5">
            <li>
              <strong className="text-slate-100">Account information.</strong> Firebase
              Authentication handles the email address and account identifier used to sign in.
              The application uses Firebase ID tokens to identify signed-in users. The application
              does not receive or store your password in its own database.
            </li>
            <li>
              <strong className="text-slate-100">Videos and reconstruction data.</strong> When
              you upload a video, the backend stores the original file, extracted frames,
              reconstruction files, and generated results in its configured data directory.
              Firestore stores job information such as the job ID, filename, status, processing
              stage, timestamps, and error state under your user account.
            </li>
            <li>
              <strong className="text-slate-100">Assistant messages.</strong> When you use the AI
              assistant while signed in, the current message and up to six recent conversation
              messages are sent to the Forensiq backend and then to Anthropic's API to generate a
              reply. The Anthropic API key is kept in the backend environment, not in the browser.
              Do not include passwords, payment details, or information you are not authorised to
              share in assistant messages.
            </li>
            <li>
              <strong className="text-slate-100">Contact messages.</strong> The contact form opens
              a draft in your own email application. The site does not submit or store that form.
              Your email provider handles the message only if you choose to send it.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Why this information is used</h2>
          <p>
            Account information is used to sign you in and keep each user's job list separate.
            Videos and generated files are used to run the reconstruction pipeline and display its
            results. Assistant messages are used to answer questions about the application.
            Contact details are used only when you choose to email the project contact.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Storage and deletion</h2>
          <p>
            Job records are stored in Firestore, while uploaded videos and generated files are
            stored on the backend host configured by the operator. The repository does not define
            an automatic retention or cleanup period for active jobs. You can delete a completed
            or failed reconstruction from the dashboard; the application then removes its
            Firestore job record and local job directory. A reconstruction that is still
            processing cannot be deleted from the dashboard.
          </p>
          <p className="mt-3">
            The application does not currently provide an account-deletion control. To request
            review of an account or data deletion request, contact
            {" "}<a className="text-blue-300 underline underline-offset-4" href="mailto:chinmay8521@gmail.com">chinmay8521@gmail.com</a>.
            No fixed response deadline is published here.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Service providers</h2>
          <p>
            The application uses Firebase Authentication and Firestore for account and job
            information. The AI assistant sends chat content to Anthropic's API when that feature
            is used. Uploaded videos and reconstruction outputs are processed by the configured
            Forensiq backend. The public repository does not identify the backend hosting provider,
            its storage region, or a complete list of deployment subprocessors. Those deployment
            details must be confirmed by the operator before production use.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Security</h2>
          <p>
            Backend job and asset endpoints require a valid Firebase sign-in and check that the
            requested job belongs to that account. The repository also includes owner-scoped
            Firestore rules. Those rules take effect only after they are deployed to the Firebase
            project. No online service can be guaranteed to be completely secure, and the current
            repository does not publish an independent security certification.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Requests and contact</h2>
          <p>
            For questions about this notice or to request review of information associated with
            your account, email
            {" "}<a className="text-blue-300 underline underline-offset-4" href="mailto:chinmay8521@gmail.com">chinmay8521@gmail.com</a>.
            Include the account email and, where relevant, the reconstruction job ID. Do not send
            passwords or access tokens.
          </p>
          <p className="mt-3">
            The public project materials do not identify a statutory grievance officer, a
            registered address, or a response timeline. This contact address is the project's
            published contact; it is not presented here as a formally appointed grievance officer.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">India-specific note</h2>
          <p>
            India's Digital Personal Data Protection Act, 2023 and the Digital Personal Data
            Protection Rules, 2025 have a phased commencement schedule. Under the Government's
            13 November 2025 notifications, sections 3 to 5, section 6(1) to 6(8) and 6(10),
            and sections 7 to 17 of the Act, together with Rules 3, 5 to 16, 22 and 23, are
            scheduled to commence eighteen months after publication, on 13 May 2027. Section
            6(9) of the Act and Rule 4 commenced after one year, on 13 November 2026; other
            specified provisions commenced on publication. Whether the Act applies to this
            project depends on the operator, the services offered, and the personal-data
            processing involved. This notice does not claim that Forensiq is DPDP-compliant.
          </p>
          <p className="mt-3">
            Before operating the service in a jurisdiction, the operator must confirm the
            applicable law, identify the responsible data fiduciary or controller, confirm
            hosting and retention arrangements, and publish any legally required rights and
            grievance process.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Legal scope</h2>
          <p>
            This notice is based on the current application source and the public project
            documentation. It is not a certification of compliance with the Digital Personal Data
            Protection Act, 2023, or any other privacy law. The operator must confirm the legal
            entity, applicable jurisdictions, data-hosting locations, retention schedule, and
            grievance arrangements before relying on this notice for a commercial or regulated
            deployment.
          </p>
        </section>
      </div>

      <div className="mt-12 flex flex-wrap gap-5 border-t border-slate-800 pt-6 text-sm">
        <Link className="text-blue-300 hover:text-blue-200" to="/">Back to Forensiq</Link>
        <Link className="text-blue-300 hover:text-blue-200" to="/terms">Terms of use</Link>
        <a className="text-blue-300 hover:text-blue-200" href="mailto:chinmay8521@gmail.com">Contact the project</a>
      </div>
    </article>
  </main>
);

export default PrivacyPolicy;
