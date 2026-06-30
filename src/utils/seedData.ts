import { collection, GeoPoint, doc, getDocs, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase';
import toast from 'react-hot-toast';

const firstNames = ["Aarav", "Vihaan", "Aditya", "Arjun", "Sai", "Riya", "Aanya", "Diya", "Isha", "Neha", "Kavya", "Rahul", "Vikram", "Sanjay", "Amit", "Priya", "Anjali", "Sneha", "Karan", "Rohit", "Deepak", "Sunil", "Pooja", "Swati", "Divya", "Rohan", "Mohit", "Tarun", "Varun", "Ravi", "Manish", "Gaurav", "Akash", "Nikhil", "Pranav", "Ishaan", "Dhruv", "Rishabh", "Yash", "Kriti", "Shruti", "Tanvi", "Nidhi", "Megha", "Shikha", "Anushka", "Nandini", "Rachna", "Payal", "Shreya"];
const lastNames = ["Sharma", "Patel", "Singh", "Kumar", "Gupta", "Desai", "Jain", "Shah", "Reddy", "Rao", "Nair", "Pillai", "Iyer", "Menon", "Das", "Bose", "Chatterjee", "Banerjee", "Sengupta", "Yadav", "Verma", "Chauhan", "Rajput", "Agarwal", "Mishra", "Pandey", "Shukla", "Tiwari", "Dubey", "Mehta", "Bhatia", "Kaur", "Ahluwalia", "Gill", "Brar", "Grewal", "Sandhu", "Dhillon", "Khatri", "Sethi", "Kohli", "Narang", "Arora", "Malhotra", "Kapur", "Chopra", "Chawla", "Bhat", "Dhar", "Kaul"];

const randomChoice = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const randomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const randomOffset = (spread: number = 0.04) => (Math.random() - 0.5) * spread;
const getPastDate = (daysAgoMax: number) => new Date(Date.now() - randomInt(1, daysAgoMax * 24 * 60 * 60 * 1000));

const generateName = () => `${randomChoice(firstNames)} ${randomChoice(lastNames)}`;

const generateUsers = (center: { lat: number, lng: number }, count: number, role: 'citizen' | 'coordinator') => {
  const users = [];
  for (let i = 0; i < count; i++) {
    const name = generateName();
    const uid = `dummy_${role}_${i + 1}`;
    
    // Spread users slightly around the current user
    const offsetLat = randomOffset(0.1); 
    const offsetLng = randomOffset(0.1);
    const finalLat = center.lat + offsetLat;
    const finalLng = center.lng + offsetLng;
    
    const latGrid = Math.round(finalLat);
    const lngGrid = Math.round(finalLng);
    const gridCell = `${latGrid},${lngGrid}`;

    const user: any = {
      uid,
      email: `${name.toLowerCase().replace(' ', '.')}@example.in`,
      displayName: name,
      photoURL: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`,
      role,
      reputationPoints: role === 'citizen' ? randomInt(0, 500) : randomInt(500, 2000),
      createdAt: getPastDate(60),
      lastActiveAt: getPastDate(2),
      lastKnownLocation: new GeoPoint(finalLat, finalLng),
      gridCell
    };
    if (role === 'coordinator') {
      user.agencyName = randomChoice(["City Works", "Waste Management", "Dept of Transportation", "Power Grid", "Parks Dept"]);
      user.strikes = randomInt(0, 3);
    }
    users.push(user);
  }
  return users;
};

const issuesData = [
  { cat: "Roadway", sev: "High", desc: "Large pothole causing traffic slowdowns and potential vehicle damage.", img: "pothole,road" },
  { cat: "Sanitation", sev: "Medium", desc: "Illegal dumping site growing on the corner of the street.", img: "garbage,dump" },
  { cat: "Utility", sev: "Low", desc: "Streetlight is out, making the sidewalk very dark at night.", img: "streetlight,dark" },
  { cat: "Public Safety", sev: "High", desc: "Fallen tree blocking the entire northbound lane.", img: "tree,fallen,road" },
  { cat: "Infrastructure", sev: "Medium", desc: "Broken pedestrian crossing signal.", img: "traffic,light,broken" },
  { cat: "Sanitation", sev: "High", desc: "Overflowing sewage from a manhole cover.", img: "sewage,water" },
  { cat: "Parks", sev: "Low", desc: "Graffiti on the park playground equipment.", img: "graffiti,park" },
  { cat: "Roadway", sev: "Medium", desc: "Faded crosswalk lines near the school zone.", img: "crosswalk,faded" },
  { cat: "Infrastructure", sev: "High", desc: "Deep cracks in the bridge pillar.", img: "crack,concrete" },
  { cat: "Utility", sev: "Medium", desc: "Leaking fire hydrant forming a large puddle.", img: "hydrant,leak" },
  { cat: "Roadway", sev: "High", desc: "Massive sinkhole in the intersection.", img: "sinkhole,road", resDesc: "Filled and paved over the sinkhole." },
  { cat: "Utility", sev: "Medium", desc: "Exposed live wires from a damaged electrical box.", img: "electrical,wire", resDesc: "Secured the box and insulated the wires." },
  { cat: "Sanitation", sev: "Low", desc: "Public trash cans overflowing.", img: "trash,overflow", resDesc: "Emptied all bins in the sector." },
  { cat: "Traffic", sev: "High", desc: "Stop sign missing at a busy intersection.", img: "intersection", resDesc: "Installed a new stop sign." },
  { cat: "Parks", sev: "Medium", desc: "Broken bench in the community park.", img: "broken,bench", resDesc: "Replaced the wooden planks on the bench." },
  { cat: "Roadway", sev: "Low", desc: "Minor cracks in the asphalt.", img: "asphalt,crack", resDesc: "Sealed the cracks." },
  { cat: "Sanitation", sev: "High", desc: "Dead animal on the side of the road.", img: "road,shoulder", resDesc: "Removed and sanitized the area." },
  { cat: "Utility", sev: "Medium", desc: "Water main break.", img: "water,street", resDesc: "Patched the pipe and restored pressure." },
  { cat: "Infrastructure", sev: "High", desc: "Pedestrian bridge railing is loose.", img: "bridge,railing", resDesc: "Welded the railing back into place." },
  { cat: "Parks", sev: "Low", desc: "Sprinklers spraying onto the sidewalk.", img: "sprinkler,sidewalk", resDesc: "Adjusted the sprinkler heads." },
  { cat: "Roadway", sev: "High", desc: "Severe flooding on main avenue due to blocked drain.", img: "flood,street", resDesc: "Cleared surface debris." },
  { cat: "Utility", sev: "Medium", desc: "Streetlamp flickering wildly.", img: "streetlamp", resDesc: "Replaced the bulb." },
  { cat: "Infrastructure", sev: "Medium", desc: "Sidewalk heavily buckled by tree roots.", img: "sidewalk,tree", resDesc: "Poured some asphalt over it." },
  { cat: "Sanitation", sev: "High", desc: "Biohazard waste discarded in alleyway.", img: "alley,trash", resDesc: "Removed the main bags." },
  { cat: "Traffic", sev: "Medium", desc: "Traffic light stuck on red.", img: "traffic,light", resDesc: "Reset the control box." }
];

export const seedDatabase = async (coords: { lat: number; lng: number }, currentUserId: string) => {
  const loadingToast = toast.loading("Seeding 100+ issues, users, notifications, and reports... (this may take a minute)");
  try {
    let batch = writeBatch(db);
    let batchCount = 0;

    const commitBatch = async () => {
      await batch.commit();
      batch = writeBatch(db);
      batchCount = 0;
    };

    // 0. Flush existing data
    const flushCollections = ['issues', 'comments', 'verifications', 'resolution_votes', 'reports', 'notifications'];
    for (const coll of flushCollections) {
      const snap = await getDocs(collection(db, coll));
      for (const d of snap.docs) {
        batch.delete(d.ref);
        batchCount++;
        if (batchCount >= 400) await commitBatch();
      }
    }
    const usersSnap = await getDocs(collection(db, 'users'));
    for (const d of usersSnap.docs) {
      if (d.id !== currentUserId) { // Preserve the real current user
        batch.delete(d.ref);
        batchCount++;
        if (batchCount >= 400) await commitBatch();
      }
    }
    
    // Create Users
    const citizens = generateUsers(coords, 60, 'citizen');
    const coordinators = generateUsers(coords, 10, 'coordinator');
    const allUsers = [...citizens, ...coordinators];

    for (const u of allUsers) {
      batch.set(doc(db, 'users', u.uid), u);
      batchCount++;
      if (batchCount >= 400) await commitBatch();
    }

    // Create Issues (Loop 4 times to generate 100 issues for rich map/insights testing)
    const issueDocs: any[] = [];
    
    for (let loop = 0; loop < 4; loop++) {
      issuesData.forEach((data, index) => {
        const globalIndex = loop * issuesData.length + index;
        const id = `seeded_issue_${globalIndex}`;
        const reporter = randomChoice(citizens);
        const createdAt = getPastDate(30); // Spread over 30 days
        
        let status = "Reported";
        const randStatus = Math.random();
        if (randStatus > 0.3) status = "Verified";
        if (randStatus > 0.6) status = "Resolved";
        if (randStatus > 0.8) status = "Closed";
        if (randStatus > 0.95) status = "Reopened";

        // Spread issues across a larger 20km radius to test clustering
        const offsetLat = randomOffset(0.2);
        const offsetLng = randomOffset(0.2);

        const issue: any = {
          reporterId: reporter.uid,
          imageUrl: `https://loremflickr.com/800/600/${data.img}/all?lock=${globalIndex}`, // Unique images
          location: new GeoPoint(coords.lat + offsetLat, coords.lng + offsetLng),
          category: data.cat,
          severity: data.sev,
          description: data.desc,
          status,
          verificationCount: status === "Reported" ? randomInt(0, 2) : randomInt(3, 15),
          createdAt,
          updatedAt: getPastDate(10),
          subscribedUserIds: Array.from(new Set([currentUserId, reporter.uid, randomChoice(allUsers).uid]))
        };

        if (status === "Resolved" || status === "Closed" || status === "Reopened") {
          const coordinator = randomChoice(coordinators);
          issue.resolvedBy = coordinator.uid;
          issue.resolvedByName = coordinator.displayName;
          issue.resolvedByAgency = coordinator.agencyName;
          issue.resolvedImageUrl = `https://loremflickr.com/800/600/fixed,${data.img}/all?lock=${globalIndex}`;
          issue.resolutionText = data.resDesc || "Resolved by city officials.";
          issue.resolvedAt = getPastDate(5);
          
          if (status === "Closed") {
            issue.resolutionConfirmations = randomInt(5, 20);
            issue.resolutionRejections = randomInt(0, 2);
          } else if (status === "Reopened") {
            issue.resolutionConfirmations = randomInt(0, 2);
            issue.resolutionRejections = randomInt(5, 20);
          } else {
            issue.resolutionConfirmations = randomInt(0, 2);
            issue.resolutionRejections = randomInt(0, 2);
          }
        }

        batch.set(doc(db, 'issues', id), issue);
        issueDocs.push({ id, ...issue });
        batchCount++;
        if (batchCount >= 400) commitBatch();
      });
    }

    if (batchCount > 0) await commitBatch();

    // Create Verifications, Comments, Notifications, and Reports
    let subBatch = writeBatch(db);
    let sBatchCount = 0;

    const commitSubBatch = async () => {
      await subBatch.commit();
      subBatch = writeBatch(db);
      sBatchCount = 0;
    };

    for (const issue of issueDocs) {
      // Add Verifications
      const numVerifs = Math.min(issue.verificationCount, 5); 
      for (let i = 0; i < numVerifs; i++) {
        const citizen = randomChoice(citizens);
        subBatch.set(doc(db, 'verifications', `${issue.id}_${citizen.uid}`), {
          issueId: issue.id,
          userId: citizen.uid,
          createdAt: getPastDate(20)
        });
        sBatchCount++;
      }

      // Add Comments
      const numComments = randomInt(0, 4);
      for (let i = 0; i < numComments; i++) {
        const user = randomChoice(allUsers);
        subBatch.set(doc(collection(db, 'comments')), {
          issueId: issue.id,
          userId: user.uid,
          userName: user.displayName,
          userPhoto: user.photoURL,
          text: randomChoice(["This is ridiculous.", "When will this be fixed?", "I saw this yesterday too.", "Thanks for reporting this!", "Looks dangerous.", "Any updates on this?", "Glad to see it verified."]),
          isOfficialResolution: false,
          createdAt: getPastDate(15)
        });
        sBatchCount++;
      }

      // Add Official Resolution Comment
      if (issue.resolvedBy) {
        const coordinator = coordinators.find(c => c.uid === issue.resolvedBy);
        if (coordinator) {
          subBatch.set(doc(collection(db, 'comments')), {
            issueId: issue.id,
            userId: coordinator.uid,
            userName: coordinator.displayName,
            userPhoto: coordinator.photoURL,
            text: issue.resolutionText,
            isOfficialResolution: true,
            resolvedImageUrl: issue.resolvedImageUrl,
            createdAt: issue.resolvedAt
          });
          sBatchCount++;
        }
      }

      if (sBatchCount >= 400) await commitSubBatch();
    }
    
    // Seed Notifications for current user
    for (let i = 0; i < 12; i++) {
      const issueRef = randomChoice(issueDocs);
      const type = randomChoice(['status', 'comment', 'vote', 'system']);
      subBatch.set(doc(collection(db, 'notifications')), {
        userId: currentUserId,
        issueId: issueRef.id,
        title: type === 'status' ? 'Status Updated' : type === 'comment' ? 'New Comment' : type === 'vote' ? 'Resolution Voted' : 'System Alert',
        message: 'There has been a recent update on an issue in your vicinity.',
        read: Math.random() > 0.6,
        createdAt: getPastDate(7),
        type,
        imageUrl: issueRef.imageUrl,
        issueCategory: issueRef.category
      });
      sBatchCount++;
      if (sBatchCount >= 400) await commitSubBatch();
    }

    // Seed Reports (Moderator UI testing)
    for (let i = 0; i < 8; i++) {
      const issueRef = randomChoice(issueDocs.filter(doc => doc.resolvedBy));
      if (!issueRef) continue;
      
      const reporter = randomChoice(citizens);
      subBatch.set(doc(collection(db, 'reports')), {
        issueId: issueRef.id,
        reporterId: reporter.uid,
        coordinatorId: issueRef.resolvedBy,
        tag: randomChoice(['Fake Resolution', 'Inappropriate Comment', 'Abuse of Power']),
        text: 'This coordinator is closing issues without actually fixing them on site.',
        createdAt: getPastDate(5)
      });
      sBatchCount++;
      if (sBatchCount >= 400) await commitSubBatch();
    }

    if (sBatchCount > 0) {
      await subBatch.commit();
    }

    toast.success("100+ issues, clustering data, notifications & reports seeded!", { id: loadingToast });
  } catch (error: any) {
    console.error("Seeding error:", error);
    toast.error("Failed to seed: " + error.message, { id: loadingToast });
  }
};
