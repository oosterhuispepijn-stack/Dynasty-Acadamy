# FM26 Attribute Reference

A reference catalog of the outfield/goalkeeper attribute system used by Football Manager (FM24-FM26 era), for comparison against Dynasty Academy's current attribute model.

## Outfield Players

### Technical
| Attribute | Description |
|---|---|
| Corners | Quality of corner delivery |
| Crossing | Quality of crosses from wide areas |
| Dribbling | Ability to beat opponents with the ball |
| Finishing | Accuracy and composure in front of goal |
| First Touch | Quality of ball control on receiving a pass |
| Free Kick Taking | Accuracy from direct free kicks |
| Heading | Accuracy and power in the air |
| Long Shots | Accuracy from outside the box |
| Long Throws | Distance/accuracy of throw-ins |
| Marking | Ability to track and stay tight to an opponent |
| Passing | Accuracy and weight of passes |
| Penalty Taking | Composure and accuracy from the spot |
| Tackling | Ability to win the ball in a challenge |
| Technique | General execution of skills (flicks, volleys, control under pressure) |

### Mental
| Attribute | Description |
|---|---|
| Aggression | Intensity and physical approach to challenges |
| Anticipation | Ability to read what will happen next |
| Bravery | Willingness to put themselves in physical danger |
| Composure | Ability to stay calm under pressure |
| Concentration | Ability to maintain focus for the full match |
| Decisions | Quality of decision-making in context |
| Determination | Drive to succeed and overcome setbacks |
| Flair | Tendency to attempt the unexpected |
| Leadership | Influence on and inspiration of teammates |
| Off the Ball | Movement and positioning without the ball |
| Positioning | Defensive/tactical positioning sense |
| Teamwork | Willingness to work for the team over individual glory |
| Vision | Ability to spot and execute the best pass/option |
| Work Rate | Effort and hustle throughout a match |

### Physical
| Attribute | Description |
|---|---|
| Acceleration | Speed to reach top pace |
| Agility | Balance and change-of-direction quickness |
| Balance | Ability to stay on feet under contact |
| Jumping Reach | Height/effectiveness of jumps for aerial duels |
| Natural Fitness | Baseline fitness and rate of recovery |
| Pace | Top running speed |
| Stamina | Ability to sustain performance across 90 minutes |
| Strength | Physical power in duels |

### Goalkeeping (GK-specific)
| Attribute | Description |
|---|---|
| Aerial Reach | Effectiveness claiming crosses/high balls |
| Command of Area | Confidence and control organizing the box |
| Communication | Organizing the defense verbally |
| Eccentricity | Tendency toward unpredictable/risky decisions |
| First Touch | Ball control (also shared with outfield) |
| Handling | Reliability catching/holding the ball |
| Kicking | Distance/accuracy of goal kicks and distribution |
| One on Ones | Composure when facing a striker in the open |
| Passing | Distribution accuracy (also shared with outfield) |
| Punching (Tendency) | Likelihood to punch rather than catch |
| Reflexes | Shot-stopping reaction speed |
| Rushing Out (Tendency) | Likelihood to come off the line |
| Throwing | Distribution accuracy with the arm |

### Hidden / Personality Attributes
These aren't shown by default and drive squad management, scouting uncertainty, and development.

| Attribute | Description |
|---|---|
| Adaptability | How well a player settles into a new club/country |
| Ambition | Desire for personal and club success |
| Controversy | Tendency to generate media/dressing-room incidents |
| Consistency | How reliably a player performs to their ability |
| Dirtiness | Tendency toward reckless/dirty play |
| Important Matches | Tendency to raise (or drop) performance in big games |
| Injury Proneness | Underlying susceptibility to injury |
| Loyalty | Resistance to interest from other clubs |
| Pressure | Ability to handle big expectations |
| Professionalism | Work ethic and self-improvement drive |
| Sportsmanship | Fair play tendency |
| Temperament | Emotional stability, discipline |
| Versatility | Comfort playing multiple positions |

### Scale
FM uses a **1-20** scale per attribute, generally read as:
- 1-5: Very weak
- 6-10: Below average
- 11-14: Average to good
- 15-17: Very good
- 18-20: World class

## Dynasty Academy — Current Attribute Model (for comparison)

Defined in `src/logic/constants.js` (`ATTRIBUTE_GROUPS`) and `src/logic/player.js`:

| Group | Attributes |
|---|---|
| Technical | shooting, passing, dribbling, ballControl, crossing |
| Physical | pace, stamina, strength, agility |
| Mental | mentality, decisions, concentration, bravery, teamwork |
| Goalkeeping | goalkeeping |

Dynasty Academy also tracks `defending` as a standalone rating (used in position weighting) and stores values on a 1-99 internal scale, displayed to players on a 1-20 scale via `toTwentyScale()`.

### Rough FM26 → Dynasty Academy Mapping
| FM26 attribute(s) | Dynasty Academy equivalent |
|---|---|
| Finishing, Long Shots, Penalty Taking, Free Kick Taking | `shooting` |
| Passing, Vision, Corners | `passing` |
| Dribbling, Technique, Flair | `dribbling` |
| First Touch | `ballControl` |
| Crossing | `crossing` |
| Marking, Tackling, Positioning | `defending` |
| Pace, Acceleration | `pace` |
| Natural Fitness, Stamina | `stamina` |
| Strength, Jumping Reach | `strength` |
| Agility, Balance | `agility` |
| Aggression, Bravery | `bravery` |
| Composure, Decisions, Anticipation | `decisions` |
| Concentration | `concentration` |
| Teamwork, Work Rate, Off the Ball | `teamwork` |
| Leadership, Determination, Professionalism, Consistency, Pressure | `mentality` |
| All goalkeeping attributes (Handling, Reflexes, Kicking, etc.) | `goalkeeping` |
| Adaptability, Ambition, Loyalty, Injury Proneness, Versatility | *not modeled yet* |

Dynasty Academy intentionally uses a **condensed** attribute set (11-12 visible attributes vs FM26's ~34) to keep player cards and comparisons readable, while still weighting position suitability (see `POSITION_WEIGHTS` / `POSITION_MODIFIERS` in `player.js`).
