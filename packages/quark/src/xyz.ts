// import { parse } from "scss-parser";

// const quark = `
// provider-geolocation[is-success] {
//   $currentCoords: data(&).coords;
//   $currentUserId: data("provider-fetch[action*='checksession'][success]").body.user_id;
//   mapbox-view-marker#current-location {
//     pin-coords: $currentCoords.longitude + " " + $currentCoords.latitude;
//   }
//   mapbox-view {
//     center-coords: $currentCoords.longitude + " " + $currentCoords.latitude;
//   }
//   provider-fetch[action="/api/v1/users/"][success] {
//     $users: data(&).body;
//     #user-list {
//       content: iterate($users);
//       mapbox-view-marker {
//         pin-coords: item.coordinate.lng + " " + item.coordinate.lat;
//       }
//     }
//     provider-fetch[action*="species"][success] {
//       $species: data(&).body;
//       action-sheet#sighting-create[is-open] form {
//         input[name="reporter_id"] {
//           value: $currentUserId;
//         }
//         input[name="timestamp"],
//         input[name="coordinate.timestamp"] {
//           value: addTimestampToJoin();
//         }
//         input[name="coordinate.lng"] {
//           value: $currentCoords.longitude;
//         }
//         input[name="coordinate.lat"] {
//           value: $currentCoords.latitude;
//         }
//         select[name="species_id"] {
//           content: iterate(sortSpecies($species));
//           option {
//             value: item.id;
//             content: item.alias;
//           }
//         }
//         .tag-selection {
//           content: iterate(mockTags());
//           input {
//             id: "tag-" + index;
//             value: item;
//           }
//           label {
//             for: "tag-" + index;
//             content: item;
//           }
//         }
//       }

//       provider-fetch[action*="sightings"][success] {
//         $sightings: data(&).body;
//         #sighting-list {
//           content: iterate(sortSightings($sightings, $currentCoords));
//           data-sighting {
//             $specie: find($species, "id", item.species_id);
//             $distance: calcDistanceKm(item.coordinate, $currentCoords);
//             $guide: getGuide(item.id);
//             $usersInSighting: getUsersInSighting($users, item.id);
//             $usersOnStandby: getUsersOnStandby($users, item.id);
//             $calculatedStatus: calculateStatus(item, $currentUserId, $usersInSighting, $usersOnStandby);
//             $animalClasses: buildAnimalClasses($specie.alias, $calculatedStatus);
//             calculated-status: $calculatedStatus;
//             .name {
//               content: $specie.alias;
//             }
//             .distance {
//               content: $distance + "km";
//             }
//             .animal-icon {
//               class: $animalClasses;
//             }
//             mapbox-view-marker {
//               pin-coords: item.coordinate.lng + " " + item.coordinate.lat;
//               pin-class: classMapToString($animalClasses);
//             }

//             // sighting detail
//             action-sheet {
//               .sighting-header {
//                 style: "background-image: url(" + $specie.thumbnail + ")";
//               }
//               .fields {
//                 content: dangerousHtml("Guide: " + $guide.name + "<br>Status: " + item.status + "<br>Distance: " + $distance + "km");
//               }
//               .sighting-tags {
//                 content: iterate(item.tags);
//                 li {
//                   content: item;
//                 }
//               }
//               .sighting-users {
//                 content: iterate($usersInSighting);
//                 li {
//                   content: item.name;
//                 }
//               }
//               .standby-users {
//                 content: iterate($usersOnStandby);
//                 li {
//                   content: item.name;
//                 }
//               }
//               #join-sighting {
//                 hidden: $calculatedStatus === "CURRENT";
//                 action: "/api/v1/users/" + $currentUserId;
//                 input[name="sighting.id"] {
//                   value: item.id;
//                 }
//                 input[name="sighting.queueTimeStamp"] {
//                   value: addTimestampToJoin();
//                 }
//               }
//             }
//             #comments-section {
//               #comments-fetcher {
//                 action: "/api/v1/comments?sighting_id=" + item.id;
//               }
//               super-form {
//                 input[name="user_id"] {
//                   value: $currentUserId;
//                 }
//                 input[name="sighting_id"] {
//                   value: item.id;
//                 }
//               }
//             }
//             /*   .sighting-navigator { */
//               /* placeholder for runtime-only require removed to keep template string content valid */
//               active: $calculatedStatus === "CURRENT";
//               h1 {
//                 content: "Active Sighting - " + $specie.alias; 
//               }
//               #leave-sighting {
//                 action: "/api/v1/users/" + $currentUserId;
//                 input[name="sighting"] {
//                   value: null;
//                 }
//               }
//               #update-sighting {
//                 action: "/api/v1/sightings/" + item.id;
//                 &[error] {
//                   $errorMessage: data(&).body.message.coordinate.timestamp[0];
//                   .error-message {
//                     content: $errorMessage;
//                   }
//                 }
//                 &:not([error]) .error-message {
//                   content: "";
//                 }
//                 input[name="coordinate.lng"] {
//                   value: $currentCoords.longitude;
//                 }
//                 input[name="coordinate.lat"] {
//                   value: $currentCoords.latitude;
//                 }
//                 input[name="coordinate.timestamp"] {
//                   value: addTimestampToJoin();
//                 }
//               }
//             }
//           }
//         }
//       }
//     }

//     provider-fetch[action*="comments"][success] {
//       $comments: data(&).body;
//       ul {
//         content: iterate($comments);
//         li {
//           $user: find($users, "id", item.user_id);
//           .username {
//             content: $user.name;
//           }
//           .comment-text {
//             content: item.message;
//           }
//         }
//       }
//     }
//   }
// }

// .sighting-navigator {
//   on-click: stopPropagation;
// }

// provider-fetch {
//   &:not([error]) #right-panel .error-message {
//     content: "";
//   }
//   &[error] #right-panel .error-message {
//     content: "Failed to fetch data. Please try again later.";
//   }
// }

// // TODO remove when lazy-loading fixed
// action-sheet[is-open] > include-content {
//   is-active: "";
// }
// action-sheet:not([is-open]) > include-content {
//   is-active: none;
// }


// `.replace(/\s\s/g, "")

// console.log(JSON.stringify(parse(quark)))