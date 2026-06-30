import { GeoPoint, Timestamp } from 'firebase/firestore';

export interface Issue {
  id: string;
  reporterId: string;
  imageUrl: string;
  location: GeoPoint;
  category: string;
  severity: "Low" | "Medium" | "High";
  description: string;
  status: "Reported" | "Verified" | "Resolved" | "Closed" | "Reopened";
  verificationCount: number;
  additionalImages?: string[];
  resolutionConfirmations?: number;
  resolutionRejections?: number;
  resolvedImageUrl?: string;
  resolutionText?: string;
  resolvedBy?: string;
  resolvedByName?: string;
  resolvedByAgency?: string;
  resolvedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  subscribedUserIds?: string[];
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: "citizen" | "coordinator";
  reputationPoints: number;
  strikes?: number;
  lastKnownLocation?: GeoPoint;
  createdAt: Timestamp;
  lastActiveAt: Timestamp;
  agencyName?: string;
  agencyDept?: string;
}

export interface Comment {
  id: string;
  issueId: string;
  userId: string;
  userName: string;
  userPhoto: string;
  text: string;
  isOfficialResolution: boolean;
  resolvedImageUrl?: string;
  createdAt: Timestamp;
}

export interface AppNotification {
  id: string;
  userId: string;
  issueId: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: Timestamp;
  type?: 'status' | 'comment' | 'vote' | 'system';
  imageUrl?: string;
  issueCategory?: string;
}

export interface Report {
  id: string;
  issueId: string;
  reporterId: string;
  coordinatorId: string;
  tag: string;
  text: string;
  createdAt: Timestamp;
}
