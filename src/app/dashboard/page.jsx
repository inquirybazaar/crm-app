// src/app/dashboard/page.jsx

'use client';

import Navbar from '@/components/user/Navbar';
import Sidebar from '@/components/user/Sidebar';
import Dashboard from './Dashboard';
import Stickyfooter from '@/components/user/Stickyfooter';

export default function page() {
    return (
        <div className="flex">
            <Sidebar />

            <div className="flex-1">
                <Navbar />

                <div className="flex-1 overflow-hidden md:overflow-visible">
                    <Dashboard />
                </div>

                <Stickyfooter />
            </div>
        </div>
    );
}
