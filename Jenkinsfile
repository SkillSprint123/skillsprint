pipeline {
    agent {
        docker {
            image 'node:22'
        }
    }

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    environment {
        HUSKY = '0'
    }

    stages {
        stage('Install') {
            steps {
                sh 'npm ci'
            }
        }
        stage('Check') {
            steps {
                sh 'npm run check'
            }
        }
        stage('Build SkillSprint') {
            steps {
                sh 'npm run build:prod'
                archiveArtifacts artifacts: 'dist/**', fingerprint: true, allowEmptyArchive: false
            }
        }
    }
}
