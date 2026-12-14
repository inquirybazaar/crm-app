const db = db.getSiblingDB('test');

db.leads.aggregate([
  { $match: { source: 'website' } },
  {
    $group: {
      _id: {
        companyId: '$companyId',
        phone: '$phone',
        createdAt: '$createdAt'
      },
      ids: { $push: '$_id' },
      count: { $sum: 1 }
    }
  },
  { $match: { count: { $gt: 1 } } }
])