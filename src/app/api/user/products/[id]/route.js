import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/config/db';
import Product from '@/models/product.model.js';
import { getCurrentUser } from '@/utils/auth';
import { uploadProductImage, deleteProductImage, } from '@/utils/productImage';
export const runtime = 'nodejs';

// ============================================================
// GET SINGLE PRODUCT
// ============================================================
export async function GET(request, { params }) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!user) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            );
        }

        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { success: false, message: 'Invalid product ID' },
                { status: 400 }
            );
        }

        const product = await Product.findOne({
            _id: id,
            companyId: user.companyId,
        });

        if (!product) {
            return NextResponse.json(
                { success: false, message: 'Product not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            product,
        });
    } catch (error) {
        console.error('GET PRODUCT ERROR:', error);

        return NextResponse.json(
            { success: false, message: 'Failed to fetch product' },
            { status: 500 }
        );
    }
}

// ============================================================
// UPDATE PRODUCT
// ============================================================
export async function PUT(request, { params }) {
    let uploadedImage = null;

    try {
        const user = await getCurrentUser(request);

        if (!user) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            );
        }

        const { id } = await params;

        const formData = await request.formData();

        const product = await Product.findOne({
            _id: id,
            companyId: user.companyId,
        });

        if (!product) {
            return NextResponse.json(
                { success: false, message: 'Product not found' },
                { status: 404 }
            );
        }

        const updateData = {};

        // Product details
        const fields = [
            'name',
            'sku',
            'description',
            'currency',
            'unit',
            'status',
        ];

        fields.forEach((field) => {
            const value = formData.get(field);

            if (value !== null) {
                updateData[field] = value.toString().trim();
            }
        });

        // Price
        const price = formData.get('price');

        if (price !== null) {
            const parsedPrice = Number(price);

            if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
                return NextResponse.json(
                    { success: false, message: 'Invalid product price' },
                    { status: 400 }
                );
            }

            updateData.price = parsedPrice;
        }

        // Specifications
        const specifications = formData.get('specifications');

        if (specifications !== null) {
            try {
                updateData.specifications = JSON.parse(specifications);
            } catch {
                return NextResponse.json(
                    { success: false, message: 'Invalid specifications format' },
                    { status: 400 }
                );
            }
        }

        const oldImageKey = product.image?.key || '';

        const imageFile = formData.get('image');
        const hasNewImage = imageFile && imageFile.size > 0;
        const removeImage = formData.get('removeImage') === 'true';

        // Upload replacement image
        if (hasNewImage) {
            uploadedImage = await uploadProductImage({
                file: imageFile,
                companyId: user.companyId.toString(),
            });

            updateData.image = uploadedImage;
        }
        // Remove existing image
        else if (removeImage) {
            updateData.image = {
                url: '',
                key: '',
            };
        }

        updateData.updatedBy = user._id;

        // Save database changes first
        Object.assign(product, updateData);

        await product.save();

        // Delete old image only after successful database update
        const shouldDeleteOldImage =
            oldImageKey &&
            (hasNewImage || removeImage);

        if (shouldDeleteOldImage) {
            try {
                await deleteProductImage(
                    oldImageKey,
                    user.companyId.toString()
                );
            } catch (error) {
                console.error('Old product image deletion failed:', error);
            }
        }

        return NextResponse.json({
            success: true,
            message: 'Product updated successfully',
            product,
        });

    } catch (error) {
        // If database update fails, clean up the newly uploaded image
        if (uploadedImage?.key) {
            try {
                const user = await getCurrentUser(request);

                if (user?.companyId) {
                    await deleteProductImage(
                        uploadedImage.key,
                        user.companyId.toString()
                    );
                }
            } catch (cleanupError) {
                console.error('New image cleanup failed:', cleanupError);
            }
        }

        console.error('Update product error:', error);

        return NextResponse.json(
            {
                success: false,
                message: error.message || 'Failed to update product',
            },
            { status: 500 }
        );
    }
}

// ============================================================
// DELETE PRODUCT + R2 IMAGE
// ============================================================
export async function DELETE(request, { params }) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!user) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            );
        }

        if (!user.companyId) {
            return NextResponse.json(
                { success: false, message: 'Company not found' },
                { status: 400 }
            );
        }

        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { success: false, message: 'Invalid product ID' },
                { status: 400 }
            );
        }

        const product = await Product.findOneAndDelete({
            _id: id,
            companyId: user.companyId,
        });

        if (!product) {
            return NextResponse.json(
                { success: false, message: 'Product not found' },
                { status: 404 }
            );
        }

        // Delete associated R2 image.
        if (product.image?.key) {
            try {
                await deleteProductImage(
                    product.image.key,
                    user.companyId.toString()
                );
            } catch (deleteError) {
                console.error('R2 IMAGE DELETE ERROR:', deleteError);
            }
        }

        return NextResponse.json({
            success: true,
            message: 'Product and associated image deleted successfully',
        });
    } catch (error) {
        console.error('DELETE PRODUCT ERROR:', error);

        return NextResponse.json(
            { success: false, message: 'Failed to delete product' },
            { status: 500 }
        );
    }
}
