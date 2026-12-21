
'use client';

import Navbar from '@/components/user/Navbar';
import Sidebar from '@/components/user/Sidebar';
import Stickyfooter from '@/components/user/Stickyfooter';
import EditInvoice from './InvoiceDetail';

export default function Page() {
    return (
        <div className="flex">
            <Sidebar />

            <div className="flex-1">
                <Navbar />

                <main className="flex-1 overflow-hidden md:overflow-visible">
                    <EditInvoice />
                </main>

                <Stickyfooter />
            </div>
        </div>
    );
}
