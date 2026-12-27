import React from "react";
import { Link } from "react-router-dom";

const TermsOfUse: React.FC = () => (
  <main className="min-h-screen bg-[#080d18] px-5 pb-20 pt-32 text-slate-100">
    <article className="mx-auto max-w-4xl">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-blue-300">Forensiq / Terms</p>
      <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">Terms of use</h1>
      <p className="mt-4 text-sm text-slate-400">Last updated: 28 December 2026</p>

      <div className="mt-10 space-y-9 text-sm leading-7 text-slate-300">
        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">About Forensiq</h2>
          <p>
            Forensiq is a video-based 3D reconstruction project. Its public documentation
            describes its intended use as research, forensic analysis, and education. The
            application can extract video frames, estimate camera poses and scene geometry,
            produce Gaussian Splatting and depth-based outputs, and display object and timeline
            information.
          </p>
          <p className="mt-3">
            The public project materials do not identify a registered business entity, registered
            address, or governing-law jurisdiction. These terms describe use of the current
            software and do not invent or designate a legal entity.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Use the service responsibly</h2>
          <p>
            You may upload only videos and other material that you own or are authorised to
            process. You are responsible for obtaining any required permissions from people,
            organisations, property owners, or other rights holders represented in the footage.
            Do not upload material unlawfully obtained or use the application to violate another
            person's privacy or rights.
          </p>
          <p className="mt-3">
            Do not attempt to access another user's reconstructions, bypass authentication,
            interfere with the backend, upload malicious files, or disrupt the service.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Accounts and reconstruction data</h2>
          <p>
            Keep your sign-in details secure and use your own account. Each reconstruction is
            associated with the account that uploaded it. You can delete completed or failed
            reconstructions from the dashboard. Reconstructions that are still processing cannot
            be deleted through the dashboard.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Limits of the results</h2>
          <p>
            Reconstruction quality depends on the source footage, camera movement, scene
            conditions, and the models and algorithms used. A 3D scene, depth map, detected object,
            trajectory, or timeline event may be incomplete or inaccurate. Outputs are
            visualisation and analysis aids; they are not certified measurements, a guarantee of
            evidentiary admissibility, or a substitute for independent verification by a qualified
            person.
          </p>
          <p className="mt-3">
            Do not rely on Forensiq as the sole basis for a legal, safety, financial, or other
            high-impact decision.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Availability and changes</h2>
          <p>
            The project may be updated, unavailable, or unable to complete a reconstruction.
            Processing may fail because of unsupported footage, missing resources, or backend
            errors. The operator may change or withdraw features as the project develops.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Payments and cancellations</h2>
          <p>
            The current application does not provide checkout, paid subscriptions, or an in-app
            purchase flow. There is therefore no refund or subscription-cancellation process
            published for this version.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-white">Contact and legal details</h2>
          <p>
            Questions about these terms can be sent to
            {" "}<a className="text-blue-300 underline underline-offset-4" href="mailto:chinmay8521@gmail.com">chinmay8521@gmail.com</a>.
            The public repository does not publish a registered business address, a formal
            grievance officer, or a governing-law clause. Those details must be confirmed by the
            operator before commercial or regulated use.
          </p>
        </section>
      </div>

      <div className="mt-12 flex flex-wrap gap-5 border-t border-slate-800 pt-6 text-sm">
        <Link className="text-blue-300 hover:text-blue-200" to="/">Back to Forensiq</Link>
        <Link className="text-blue-300 hover:text-blue-200" to="/privacy">Privacy notice</Link>
        <a className="text-blue-300 hover:text-blue-200" href="mailto:chinmay8521@gmail.com">Contact the project</a>
      </div>
    </article>
  </main>
);

export default TermsOfUse;
