// src/app/email/page.jsx
'use client';

import Navbar from '@/components/user/Navbar';
import Sidebar from '@/components/user/Sidebar';
import Email from './Email';
import Stickyfooter from '@/components/user/Stickyfooter';

export default function Page() {
    return (
        <div className="flex h-screen overflow-hidden bg-app">

            {/* CRM Sidebar */}
            <Sidebar />

            {/* Main Content */}
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">

                {/* Top Navbar */}
                <div className="z-40 shrink-0">
                    <Navbar />
                </div>

                {/* Page Content */}
                <main className="min-h-0 flex-1 overflow-hidden">
                    <Email />
                </main>

                {/* Footer */}
                <div className="z-40 shrink-0">
                    <Stickyfooter />
                </div>

            </div>
        </div>
    );
}