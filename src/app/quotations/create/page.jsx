
'use client';

import Navbar from '@/components/user/Navbar';
import Sidebar from '@/components/user/Sidebar';
import Stickyfooter from '@/components/user/Stickyfooter';
import CreateQuotation from './Create';

export default function Page() {
    return (
        <div className="flex">
            <Sidebar />

            <div className="flex-1 overflow-hidden md:overflow-visible">
                <Navbar />

                <main>
                    <CreateQuotation />
                </main>

                <Stickyfooter />
            </div>
        </div>
    );
}
