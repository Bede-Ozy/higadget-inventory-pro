import React, { useState } from 'react';
import { collection, getDocs, writeBatch, doc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Database, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

const Migrate = () => {
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState(null);

  const runMigration = async () => {
    setProcessing(true);
    try {
      const snap = await getDocs(collection(db, 'stock_movements'));
      const batch = writeBatch(db);
      let count = 0;

      snap.forEach((document) => {
        const data = document.data();
        const update = {};

        // 1. Convert fromLocation -> from
        if (data.fromLocation) {
          update.from = data.fromLocation;
          update.fromLocation = null; // Remove old field (optional, set to null to delete)
        }

        // 2. Convert toLocation -> to
        if (data.toLocation) {
          update.to = data.toLocation;
          update.toLocation = null; // Remove old field
        }

        // 3. Handle missing fields based on type
        if (data.type === 'purchase' && !update.from && !data.from) {
          update.from = 'supplier';
        }
        if (data.type === 'purchase' && !update.to && !data.to) {
          update.to = 'warehouse';
        }
        if (data.type === 'sale' && !update.to && !data.to) {
          update.to = 'customer';
        }
        if (data.type === 'sale' && !update.from && !data.from) {
          update.from = 'shop';
        }

        if (Object.keys(update).length > 0) {
          batch.update(doc(db, 'stock_movements', document.id), update);
          count++;
        }
      });

      await batch.commit();
      setResults(`Successfully migrated ${count} movement records.`);
      toast.success("Migration complete!");
    } catch (e) {
      console.error(e);
      toast.error("Migration failed: " + e.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto mt-12">
      <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100">
        <div className="p-8 bg-brand-purple text-white">
          <div className="flex items-center space-x-3 mb-2">
            <Database className="w-8 h-8" />
            <h1 className="text-2xl font-bold">Database Migration Tool</h1>
          </div>
          <p className="text-purple-100">Standardize stock_movements schema (fromLocation/toLocation &rarr; from/to)</p>
        </div>

        <div className="p-8">
          {!results ? (
            <div className="space-y-6">
              <div className="flex items-start space-x-4 p-4 bg-amber-50 rounded-xl border border-amber-100 text-amber-800">
                <AlertCircle className="w-6 h-6 flex-shrink-0 mt-1" />
                <div>
                  <p className="font-bold">Caution</p>
                  <p className="text-sm">This will modify all records in the <code className="bg-amber-100 px-1 rounded">stock_movements</code> collection. Ensure you have backed up your data if necessary.</p>
                </div>
              </div>

              <button
                onClick={runMigration}
                disabled={processing}
                className="w-full py-4 bg-brand-purple text-white rounded-xl font-bold shadow-lg hover:bg-purple-700 transition-all flex justify-center items-center"
              >
                {processing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    Migrating Records...
                  </>
                ) : (
                  "Run Migration Now"
                )}
              </button>
            </div>
          ) : (
            <div className="text-center py-8">
              <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h2 className="text-xl font-bold text-gray-900 mb-2">Migration Successful</h2>
              <p className="text-gray-600">{results}</p>
              <button 
                onClick={() => window.location.href = '/admin'}
                className="mt-6 text-brand-purple font-bold hover:underline"
              >
                Return to Dashboard
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Migrate;
