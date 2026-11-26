import * as userRepository from "../repositories/user.repository.js";

export const isSessionRevisionCurrent = (sessionUser, user) => (
  sessionUser != null && user != null &&
  Number.isSafeInteger(sessionUser.sessionRevision ?? 0) &&
  (sessionUser.sessionRevision ?? 0) >= 0 &&
  Number.isSafeInteger(user.sessionRevision ?? 0) &&
  (user.sessionRevision ?? 0) >= 0 &&
  (sessionUser.sessionRevision ?? 0) === (user.sessionRevision ?? 0)
);

export const isAuthenticated = async (req, res, next) => {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ message: "No autorizado" });
  }

  try {
    const user = req.tenantAuthority?.user || await userRepository.findById(req.session.user.id);
    if (!user || user.isActive !== true ||
      !isSessionRevisionCurrent(req.session.user, user)) {
      return res.status(401).json({ message: "No autorizado" });
    }

    req.authenticatedUser = user;
    next();
  } catch (error) {
    next(error);
  }
};
