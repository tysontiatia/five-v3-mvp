/**
 * QuestionFactory
 * 
 * A service to generate deterministic, non-repeating questions for games.
 */

import { Question } from '@/src/types';

// Question templates with categories
const TEMPLATES = [
    {
        type: 'next-play',
        category: 'play-prediction',
        difficulty: 1,
        generate: () => ({
            prompt: 'What will happen on the next play?',
            options: [
                { id: 'run', label: 'Run play' },
                { id: 'pass', label: 'Pass play' },
                { id: 'turnover', label: 'Turnover' }
            ]
        })
    },
    {
        type: 'scoring',
        category: 'scoring',
        difficulty: 2,
        generate: () => ({
            prompt: 'What will be the next scoring play?',
            options: [
                { id: 'td', label: 'Touchdown' },
                { id: 'fg', label: 'Field Goal' },
                { id: 'safety', label: 'Safety' },
                { id: 'none', label: 'No more scoring' }
            ]
        })
    },
    {
        type: 'turnover',
        category: 'defense',
        difficulty: 2,
        generate: () => ({
            prompt: 'Will the defense force a turnover on this drive?',
            options: [
                { id: 'int', label: 'Interception' },
                { id: 'fumble', label: 'Fumble recovery' },
                { id: 'downs', label: 'Turnover on downs' },
                { id: 'no', label: 'No turnover' }
            ]
        })
    },
    {
        type: 'drive-outcome',
        category: 'drive',
        difficulty: 1,
        generate: () => ({
            prompt: 'How will this drive end?',
            options: [
                { id: 'td', label: 'Touchdown' },
                { id: 'fg', label: 'Field Goal' },
                { id: 'punt', label: 'Punt' },
                { id: 'turnover', label: 'Turnover' }
            ]
        })
    },
    {
        type: 'red-zone',
        category: 'scoring',
        difficulty: 3,
        generate: () => ({
            prompt: 'Will the offense score a touchdown in the red zone?',
            options: [
                { id: 'yes', label: 'Yes' },
                { id: 'no', label: 'No' }
            ]
        })
    }
];

class QuestionFactoryClass {
    private lastTemplateType: string | null = null;
    private random: () => number;
    private questionCounter = 0;

    constructor() {
        this.random = Math.random;
    }

    /**
     * Set a seed for the random number generator
     * Useful for testing and reproducibility
     */
    setSeed(seed: number): void {
        // Simple seeded random function
        let currentSeed = seed;
        this.random = () => {
            currentSeed = (currentSeed * 9301 + 49297) % 233280;
            return currentSeed / 233280;
        };
    }

    /**
     * Generate a new question
     */
    generate(gameContext: { gameId: string }): Question {
        // Filter templates to avoid repeating the last template type
        const availableTemplates = TEMPLATES.filter(t =>
            t.type !== this.lastTemplateType || TEMPLATES.length <= 1
        );

        // Select a random template
        const templateIndex = Math.floor(this.random() * availableTemplates.length);
        const template = availableTemplates[templateIndex];

        // Remember this template to avoid immediate repetition
        this.lastTemplateType = template.type;

        // Generate the question content from the template
        const { prompt, options } = template.generate();

        // Create a unique ID for this question
        const id = `q-${Date.now()}-${this.questionCounter++}`;

        // Assemble the full question object
        const question: Question = {
            id,
            gameId: gameContext.gameId,
            prompt,
            options: options.map((opt, i) => ({
                id: `${id}-${opt.id}`,
                label: opt.label
            })),
            status: 'open',
            // Include metadata for categories and difficulty
            metadata: {
                category: template.category,
                type: template.type,
                difficulty: template.difficulty
            }
        };

        return question;
    }
}

// Export a singleton instance
export const QuestionFactory = new QuestionFactoryClass();

// Also export the class for testing
export { QuestionFactoryClass };
