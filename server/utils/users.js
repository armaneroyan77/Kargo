const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;

const signToken = (user) =>
  jwt.sign({ id: user._id.toString(), name: user.name }, JWT_SECRET, { expiresIn: '7d' });
// Օգտատիրոջ սեփական տվյալները (ներառյալ email և հեռախոս)
const publicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  region: user.region || '',
  city: user.city || '',
  avatar: user.avatar || '',
  bio: user.bio || '',
  skills: user.skills || [],
  contactMethods: user.contactMethods || [],
  isAdmin: !!user.isAdmin,
  createdAt: user.createdAt,
});
// Ուրիշներին երևացող պրոֆիլ (առանց email-ի և հեռախոսի)
const profileView = (user) => ({
  id: user._id.toString(),
  name: user.name,
  region: user.region || '',
  city: user.city || '',
  avatar: user.avatar || '',
  bio: user.bio || '',
  skills: user.skills || [],
  contactMethods: user.contactMethods || [],
  createdAt: user.createdAt,
});

module.exports = { signToken, publicUser, profileView };
