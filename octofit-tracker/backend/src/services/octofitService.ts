import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';


function badRequest(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(_input: unknown) {
  if (!_input || typeof _input !== 'object') {
    throw badRequest('Invalid activity');
  }

  const input = _input as Record<string, unknown>;
  const { userId, teamId, type, minutes } = input;
  if (
    typeof userId !== 'string'
    || !mongoose.isValidObjectId(userId)
    || typeof teamId !== 'string'
    || !mongoose.isValidObjectId(teamId)
    || typeof type !== 'string'
    || type.trim().length === 0
    || typeof minutes !== 'number'
    || !Number.isFinite(minutes)
    || minutes <= 0
  ) {
    throw badRequest('Invalid activity');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).select('_id').lean(),
    Team.findById(teamId).select('_id').lean(),
  ]);
  if (!user || !team) {
    throw badRequest('User or team not found');
  }

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  if (!_input || typeof _input !== 'object') {
    throw badRequest('Invalid team');
  }

  const input = _input as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const mascot = typeof input.mascot === 'string' ? input.mascot.trim() : '';
  if (!name || !mascot) {
    throw badRequest('Team name and mascot are required');
  }

  if (input.members !== undefined && !Array.isArray(input.members)) {
    throw badRequest('Team members must be an array');
  }
  const memberIds = [...new Set((input.members ?? []) as unknown[])];
  if (
    memberIds.some((memberId) => typeof memberId !== 'string' || !mongoose.isValidObjectId(memberId))
  ) {
    throw badRequest('Invalid team member');
  }

  const validMemberIds = await User.find({
    _id: { $in: memberIds },
  }).select('_id').lean();
  if (validMemberIds.length !== memberIds.length) {
    throw badRequest('Team member not found');
  }

  return Team.create({
    name,
    mascot,
    members: validMemberIds.map((member) => member._id),
  });
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    { $sort: { totalPoints: -1 } },
  ]);

  const teams = await Team.find({
    _id: { $in: totals.map((entry) => entry._id) },
  }).select('_id name').lean();
  const teamNames = new Map(teams.map((team) => [team._id.toString(), team.name]));

  return totals
    .filter((entry) => teamNames.has(entry._id.toString()))
    .map((entry, index) => ({
      teamName: teamNames.get(entry._id.toString()) as string,
      totalPoints: entry.totalPoints,
      rank: index + 1,
    }));
}

export async function suggestWorkouts(_userEmail: string) {
  const email = _userEmail.trim().toLowerCase();
  const user = await User.findOne({ email }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();
  const activityType = recentActivity?.type?.toLowerCase();
  let focus = user.fitnessGoal?.toLowerCase() || '';
  if (activityType === 'run' || activityType === 'cycle' || activityType === 'walk') {
    focus = 'endurance';
  } else if (activityType === 'strength') {
    focus = 'strength';
  }

  const workouts = await Workout.find(focus ? { focus } : {}).lean();
  const reason = recentActivity
    ? `Matched to your recent ${recentActivity.type} activity${focus ? ` and ${focus} focus` : ''}.`
    : `Matched to your ${focus || 'current'} fitness goal.`;

  return workouts.map((workout) => ({
    ...workout,
    reason,
  }));
}

export { User };
