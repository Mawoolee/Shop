// backend/scripts/migrate-products.js

const mongoose = require('mongoose');
const Product = require('../models/Product');
const Store = require('../models/Store');

async function migrateProducts() {
  try {
    // ✅ Get all stores
    const stores = await Store.find({});
    
    for (const store of stores) {
      // ✅ Find products without storeId or with wrong storeId
      const products = await Product.find({
        $or: [
          { storeId: { $exists: false } },
          { storeId: null }
        ]
      });
      
      for (const product of products) {
        // ✅ Assign storeId to product
        product.storeId = store._id;
        await product.save();
        console.log(`✅ Migrated product ${product._id} to store ${store._id}`);
      }
    }
    
    console.log('✅ Migration complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

migrateProducts();