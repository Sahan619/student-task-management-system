pipeline {
    agent {
        label 'rootless-docker'
    }

    options {
        skipDefaultCheckout(true)
    }

    environment {
        COMPOSE_PROJECT_NAME = 'student-management'
    }

    stages {

        stage('Checkout') {
            steps {
                git branch: 'main',
                    url: 'https://github.com/Sahan619/student-task-management-system.git'
            }
        }

        stage('Backend Test') {
            steps {
                sh '''
                    docker run --rm \
                    -v "$WORKSPACE/server:/app" \
                    -w /app node:22-alpine \
                    sh -c "npm ci && npm test"
                '''
            }
        }

        stage('Frontend Build') {
            steps {
                sh '''
                    docker run --rm \
                    -v "$WORKSPACE/client:/app" \
                    -w /app node:22-alpine \
                    sh -c "npm ci && npm run lint && npm test && npm run build"
                '''
            }
        }

        stage('Prepare Environment') {
            steps {
                withCredentials([
                    string(credentialsId: 'mysql-root-password', variable: 'MYSQL_ROOT_PASSWORD'),
                    string(credentialsId: 'jwt-secret', variable: 'JWT_SECRET')
                ]) {
                    sh '''
                        umask 077
	                printf 'MYSQL_ROOT_PASSWORD=%s\\nJWT_SECRET=%s\\n' \
                        "$MYSQL_ROOT_PASSWORD" "$JWT_SECRET" > .env
                    '''
                }
            }
        }

        stage('Docker Build') {
            steps {
                sh 'docker compose build'
            }
        }
	        stage('Push Images to Docker Hub') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'dockerhub-credentials',
                        usernameVariable: 'DOCKERHUB_USERNAME',
                        passwordVariable: 'DOCKERHUB_TOKEN'
                    )
                ]) {
                    sh '''
                        set +x

                        echo "$DOCKERHUB_TOKEN" | docker login \
                            -u "$DOCKERHUB_USERNAME" \
                            --password-stdin

                        docker compose push backend frontend

                        docker logout
                    '''
                }
            }
        }
        stage('Deploy') {
            steps {
                sh 'docker compose up -d --wait --wait-timeout 120'
            }
        }

        stage('Verify') {
            steps {
                sh 'docker compose ps && docker compose exec -T frontend wget -q -O - http://127.0.0.1:5173/api/ready'
            }
        }
    }

    post {
        always {
            sh 'rm -f .env'
        }
    }
}
