// src/app/call-logs/page.jsx

'use client';

import Navbar from '@/components/user/Navbar';
import Sidebar from '@/components/user/Sidebar';
import Stickyfooter from '@/components/user/Stickyfooter';
import EditCallLog from './EditCall';

export default function page() {
    return (
        <div className="flex">
            <Sidebar />

            <div className="overflow-hidde flex-1">
                <Navbar />

                <main className="">
                    <EditCallLog />
                </main>

                <Stickyfooter />
            </div>
        </div>
    );
}
