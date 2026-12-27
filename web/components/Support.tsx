import React, { useState } from "react";
import { Mail, Send } from "lucide-react";

const Support: React.FC = () => {
  const [form, setForm] = useState({
    name: "",
    email: "",
    organization: "",
    message: "",
  });

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const subject = encodeURIComponent(`Forensiq support request from ${form.name}`);
    const body = encodeURIComponent(
      `Name: ${form.name}\nEmail: ${form.email}\nOrganization: ${form.organization}\n\nMessage:\n${form.message}`,
    );
    window.location.href = `mailto:chinmay8521@gmail.com?subject=${subject}&body=${body}`;
  };

  return (
    <main className="min-h-screen bg-[#0a0e1a] text-white px-6 pt-32 pb-20">
      <div className="max-w-4xl mx-auto">
        <div className="mb-12">
          <p className="text-xs uppercase tracking-[0.2em] text-blue-400 mb-4">Forensiq assistance</p>
          <h1 className="text-4xl md:text-5xl font-black mb-4" style={{ fontFamily: '"Orbitron", monospace' }}>
            SUPPORT
          </h1>
          <p className="text-slate-400 max-w-2xl leading-7">
            Contact the Forensiq team for help with your account, reconstruction workflow, or project issues.
          </p>
        </div>

        <div className="grid md:grid-cols-[1.2fr_0.8fr] gap-8">
          <form onSubmit={handleSubmit} className="p-7 border border-slate-800 rounded-md space-y-5" style={{ background: "#101722" }}>
            <h2 className="text-xl font-semibold">Send a support request</h2>
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-2">Full name</label>
              <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="w-full px-4 py-3 rounded-md bg-slate-900 border border-slate-700 text-white outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-2">Email address</label>
              <input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="w-full px-4 py-3 rounded-md bg-slate-900 border border-slate-700 text-white outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-2">Organization</label>
              <input value={form.organization} onChange={(event) => setForm({ ...form, organization: event.target.value })} className="w-full px-4 py-3 rounded-md bg-slate-900 border border-slate-700 text-white outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-2">How can we help?</label>
              <textarea required rows={5} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} className="w-full px-4 py-3 rounded-md bg-slate-900 border border-slate-700 text-white outline-none focus:border-blue-500 resize-y" />
            </div>
            <button type="submit" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors">
              <Send size={16} /> Open email draft
            </button>
            <p className="text-xs text-slate-500">Your email application will open with the request. This site does not send or store the message.</p>
          </form>

          <aside className="space-y-5">
            <div className="border-t border-slate-700 pt-5">
              <div className="flex items-center gap-2 text-slate-300 mb-3"><Mail size={17} className="text-blue-400" /> Email support</div>
              <a className="text-blue-300 hover:text-blue-200" href="mailto:chinmay8521@gmail.com">chinmay8521@gmail.com</a>
            </div>
            <p className="text-sm text-slate-500 leading-7">
              Include the page you were using and a short description of the issue so it can be reviewed.
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
};

export default Support;
