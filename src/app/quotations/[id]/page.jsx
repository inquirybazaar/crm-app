
'use client';

import Navbar from '@/components/user/Navbar';
import Sidebar from '@/components/user/Sidebar';
import Stickyfooter from '@/components/user/Stickyfooter';
import QuotationDetail from './QuotationDetail';

export default function Page() {
    return (
        <div className="flex">
            <div className="print:hidden">
                <Sidebar />
            </div>

            <div className="min-w-0 flex-1 overflow-hidden md:overflow-visible">
                <div className="print:hidden">
                    <Navbar />
                </div>

                <main>
                    <QuotationDetail />
                </main>

                <div className="print:hidden">
                    <Stickyfooter />
                </div>
            </div>
        </div>
    );
}
