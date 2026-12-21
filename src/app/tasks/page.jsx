// src/app/tasks/page.jsx

'use client';

import Navbar from '@/components/user/Navbar';
import Sidebar from '@/components/user/Sidebar';
import Stickyfooter from '@/components/user/Stickyfooter';
import Task from './Task';

export default function page() {
    return (
        <div className="flex">
            <Sidebar />

            <div className="flex-1">
                <Navbar />

                <main className="flex-1 overflow-hidden md:overflow-visible">
                    <Task />
                </main>
                <Stickyfooter />
            </div>
        </div>
    );
}
